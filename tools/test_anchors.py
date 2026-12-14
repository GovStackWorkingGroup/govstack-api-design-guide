"""Regression checks for stable rule anchors in both maintenance tools."""

import tempfile
import unittest
from pathlib import Path

from anchors import PRESERVED_RULE_ANCHORS, expected_anchor
from build_rules_index import BuildError, collect_page

KINDS = {"sections": {"1": ["read", "write", "events"], "5": ["read", "write"], "9": ["read", "write", "events"], "10": ["read", "write", "events"]}, "rules": {}}
from check_links import Checker


class StableAnchorTests(unittest.TestCase):
    def check_heading(self, heading, anchor, accepted):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            section = heading.split(".", 1)[0]
            page = root / f"{section}-rules.md"
            lines = [
                f"# {section}. Rules",
                "**Applies to:** OpenAPI surface.",
                f'## {heading} <a href="#{anchor}" id="{anchor}"></a>',
                "**[R]** Custom methods **MAY** use a colon suffix.",
            ]
            page.write_text("\n".join(lines) + "\n", encoding="utf-8")
            checker = Checker(root)
            checker.collect_anchors(page, lines)
            if accepted:
                collect_page(root, page, set(), KINDS)
                self.assertEqual(checker.failures, [])
            else:
                with self.assertRaises(BuildError):
                    collect_page(root, page, set(), KINDS)
                self.assertTrue(checker.failures)

    def test_renamed_rule_retains_original_anchor(self):
        self.check_heading("5.8 Custom operations", "58-actions-as-sub-resources", True)

    def test_verification_details_retain_original_anchor(self):
        self.check_heading("1.9 Verification details", "19-rule-enforcement-classes", True)

    def test_preserved_anchors_cover_only_numbered_rules(self):
        self.assertLessEqual({"1.9", "3.1", "5.8", "12.10"}, set(PRESERVED_RULE_ANCHORS))
        self.assertFalse({"5.9", "9.10", "10.6"} & set(PRESERVED_RULE_ANCHORS))

    def test_retired_rule_numbers_have_no_preserved_anchor(self):
        for rule_id, title in (("5.9", "Unversioned health endpoint"),
                               ("9.10", "GovStack extension prefix"),
                               ("10.6", "RFC 5322 email addresses")):
            with self.subTest(rule=rule_id):
                self.assertEqual(expected_anchor(f"{rule_id} {title}"),
                                 f"{rule_id.replace('.', '')}-{title.lower().replace(' ', '-')}")

    def test_unnumbered_headings_at_any_level_require_their_slug(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            page = root / "20-conformance.md"
            lines = [
                "## Good practice <a href=\"#good-practice\" id=\"good-practice\"></a>",
                "### One canonical OpenAPI entrypoint <a href=\"#one-canonical-openapi-entrypoint\" id=\"one-canonical-openapi-entrypoint\"></a>",
                "### Passes the GovStack Spectral ruleset <a href=\"#spectral\" id=\"spectral\"></a>",
            ]
            checker = Checker(root)
            checker.collect_anchors(page, lines)
            self.assertEqual(len(checker.failures), 1)
            self.assertIn("passes-the-govstack-spectral-ruleset", checker.failures[0])

    def test_renaming_does_not_permit_replacing_a_preserved_anchor(self):
        self.check_heading("5.8 Custom operations", "58-custom-operations", False)

    def test_other_rules_still_require_their_heading_slug(self):
        self.assertNotIn("5.99", PRESERVED_RULE_ANCHORS)
        self.check_heading("5.99 Example resources", "599-example-resources", True)
        self.check_heading("5.99 Example resources", "599-resources", False)


if __name__ == "__main__":
    unittest.main()
