"""Checks for the rule level and API-kind fields of the rules index."""

import re
import tempfile
import unittest
from pathlib import Path

from anchors import expected_anchor
from build_rules_index import (
    BuildError,
    check_kind_overrides,
    collect,
    collect_page,
    load_rule_kinds,
    parse_body,
    render_all_rules_md,
    render_rules_yaml,
    render_targets,
    rule_kinds,
)

HINT = ["# 7. HTTP status codes", "**Applies to:** OpenAPI surface."]


def heading(rule_id, title):
    slug = expected_anchor(f"{rule_id} {title}")
    return f'## {rule_id} {title} <a href="#{slug}" id="{slug}"></a>'


class RuleLevelTests(unittest.TestCase):
    def test_level_is_the_single_family_of_the_first_paragraph(self):
        body = ["**[M]** Clients **MUST** send it and **MUST NOT** forge it.", "",
                "A server **MAY** log it."]
        rule_class, level, _text = parse_body(body)
        self.assertEqual(rule_class, "M")
        self.assertEqual(level, "MUST")

    def test_should_family_level(self):
        _cls, level, _text = parse_body(["**[R]** Endpoints **SHOULD NOT** do this."])
        self.assertEqual(level, "SHOULD")

    def test_informative_rule_has_no_level(self):
        rule_class, level, _text = parse_body(["Sparse fieldsets are out of scope."])
        self.assertEqual(rule_class, "informative")
        self.assertIsNone(level)

    def test_mixed_first_paragraph_is_rejected(self):
        with self.assertRaises(BuildError):
            parse_body(["**[M]** It **MUST** paginate and **SHOULD** sort."])

    def test_stronger_keyword_after_the_first_paragraph_is_rejected(self):
        with self.assertRaises(BuildError):
            parse_body(["**[M+R]** Reads **SHOULD** advertise `ETag`.", "",
                        "A strong validator **MUST** be used."])

    def test_weaker_keywords_may_follow(self):
        _cls, level, _text = parse_body(["**[M]** It **MUST** paginate.", "",
                                         "It **SHOULD** sort and **MAY** count."])
        self.assertEqual(level, "MUST")

    def test_example_blocks_are_not_checked(self):
        body = ["**[M]** It **SHOULD** paginate.", "",
                "**Example (informative).**", "", "```yaml",
                "description: this MUST not count", "```"]
        _cls, level, _text = parse_body(body)
        self.assertEqual(level, "SHOULD")

    def test_prose_example_ends_at_paragraph_boundary(self):
        body = ["**[M]** Clients **MUST** report a failure.", "",
                "**Example (informative).** An error can include a pointer.", "",
                "The pointer **MAY** identify an array entry."]
        _, _, text = parse_body(body)
        self.assertNotIn("An error can", text)
        self.assertIn("The pointer **MAY**", text)

    def test_multiline_example_with_a_fence_keeps_the_following_clause(self):
        body = ["**[M]** Clients **MUST** report a failure.", "",
                "**Example (informative).** A sample", "error payload.", "",
                "```json", '{"error": "example"}', "```", "",
                "Clients **MAY** retry."]
        _, _, text = parse_body(body)
        self.assertEqual(text, "Clients **MUST** report a failure.\nClients **MAY** retry.")

    def test_prose_example_does_not_hide_a_stronger_keyword(self):
        with self.assertRaises(BuildError):
            parse_body(["**[M]** It **SHOULD** paginate.", "",
                        "**Example (informative).** A page of results.", "",
                        "It **MUST** count."])

    def test_hidden_class_and_verification_block_are_not_rule_text(self):
        body = [
            "<!-- rule-class: M -->",
            "",
            "Clients **MUST** send it.",
            "",
            "<!-- verification:start -->",
            "**Verification:** Automated check",
            "",
            "The coverage note says what reviewers **MUST NOT** assume.",
            "<!-- verification:end -->",
        ]
        rule_class, level, text = parse_body(body)
        self.assertEqual(rule_class, "M")
        self.assertEqual(level, "MUST")
        self.assertEqual(text, "Clients **MUST** send it.")

    def test_hidden_and_visible_classes_must_not_conflict(self):
        with self.assertRaisesRegex(BuildError, "conflicting rule classes"):
            parse_body([
                "<!-- rule-class: R -->",
                "**[M]** Clients **MUST** send it.",
            ])

    def test_conflicting_hidden_classes_are_rejected(self):
        with self.assertRaisesRegex(BuildError, "conflicting rule-class metadata"):
            parse_body([
                "<!-- rule-class: M -->",
                "<!-- rule-class: R -->",
                "Clients **MUST** send it.",
            ])

    def test_malformed_hidden_class_is_rejected(self):
        with self.assertRaisesRegex(BuildError, "malformed rule-class metadata"):
            parse_body([
                "<!-- rule-class: machine -->",
                "Clients **MUST** send it.",
            ])

    def test_hidden_class_must_directly_precede_requirement(self):
        with self.assertRaisesRegex(BuildError, "directly precede"):
            parse_body([
                "Introductory prose.",
                "",
                "<!-- rule-class: M -->",
                "",
                "Clients **MUST** send it.",
            ])

    def test_hidden_class_requires_generated_verification(self):
        with self.assertRaisesRegex(BuildError, "requires a generated verification block"):
            parse_body([
                "<!-- rule-class: M -->",
                "",
                "Clients **MUST** send it.",
            ])

    def test_unclosed_verification_block_is_rejected(self):
        with self.assertRaisesRegex(BuildError, "verification block"):
            parse_body([
                "<!-- rule-class: M -->",
                "Clients **MUST** send it.",
                "",
                "<!-- verification:start -->",
                "**Verification:** Automated check",
                "",
                "A coverage note.",
            ])

    def test_malformed_verification_marker_is_rejected(self):
        with self.assertRaisesRegex(BuildError, "malformed verification marker"):
            parse_body([
                "<!-- rule-class: M -->",
                "Clients **MUST** send it.",
                "",
                "<!-- verification:start-->",
                "**Verification:** Automated check",
                "",
                "A coverage note.",
                "<!-- verification:end -->",
            ])


class RuleKindTests(unittest.TestCase):
    TABLE = {"sections": {"7": ["read", "write"]}, "rules": {"7.2": ["write"]}}

    def test_book_kinds_table(self):
        table = load_rule_kinds(Path(__file__).resolve().parents[1])
        self.assertEqual(set(rule_kinds("19.4", table)), {"read", "write", "events"})
        self.assertEqual(rule_kinds("16.7", table), ["deployment"])
        for rule_id in ("2.1", "5.1"):
            with self.subTest(rule=rule_id):
                self.assertEqual(rule_kinds(rule_id, table), ["read", "write"])
        self.assertNotIn("20", table["sections"])

    def test_every_book_rule_has_generated_verification_details(self):
        root = Path(__file__).resolve().parents[1]
        (rules, _page_infos), (profile_rules, _profile_infos) = collect(root)
        self.assertEqual(len(rules), 56)
        self.assertEqual(len(profile_rules), 36)
        introduction = (root / "1-introduction.md").read_text(encoding="utf-8")
        legend = introduction.split("## 1.9 ", 1)[1].split("## 1.10 ", 1)[0]
        for rule in rules + profile_rules:
            with self.subTest(rule=rule["id"]):
                self.assertTrue(rule["verification_summary"])
                self.assertTrue(rule["verification_detail"])
                self.assertIn(f"| {rule['verification_summary'].rstrip('.')} |", legend)

    def test_navigation_matches_page_headings(self):
        root = Path(__file__).resolve().parents[1]
        summary = (root / "SUMMARY.md").read_text(encoding="utf-8")
        links = re.findall(r"^\* \[([^\]]+)\]\(([^)]+\.md)\)", summary, re.MULTILINE)
        self.assertTrue(links)
        for label, path in links:
            if path == "README.md":  # The home link uses the short label Overview.
                continue
            with self.subTest(page=path):
                page = (root / path).read_text(encoding="utf-8")
                self.assertEqual(label, re.search(r"^# (.+)$", page, re.MULTILINE).group(1))

    def test_editor_checklist_links_each_core_rule_and_convention(self):
        root = Path(__file__).resolve().parents[1]
        (rules, _), _ = collect(root)
        checklist = (root / "guides/spec-editor-checklist.md").read_text(encoding="utf-8")
        self.assertNotIn("- [ ]", checklist)
        cursor = next(line for line in checklist.splitlines() if "[12.2]" in line)
        for term in ("default", "maximum", "pageSize", "tie-breaker"):
            self.assertIn(term, cursor)
        for rule in rules:
            self.assertIn(f"(../{rule['page']}#{rule['anchor']})", checklist)
        page = "part-e/20-conformance-and-validation.md"
        chapter = (root / page).read_text(encoding="utf-8")
        for anchor in re.findall(r'^### .*? id="([^"]+)"', chapter, re.MULTILINE):
            self.assertIn(f"(../{page}#{anchor})", checklist)

    def test_registration_walkthrough_matches_the_two_reference_examples(self):
        root = Path(__file__).resolve().parents[1]
        how_to = (root / "how-to-use-this-guide.md").read_text(encoding="utf-8")
        operation = (root / "part-a/4-documentation-requirements.md").read_text(encoding="utf-8")
        coverage = (root / "part-e/20-conformance-and-validation.md").read_text(encoding="utf-8")
        draft = coverage.split("draftRequirements:", 1)[1].split("```", 1)[0]
        for value in ("govstack-bb-registration-fr#req-2", "retrieveApplication"):
            for source in (how_to, operation, draft):
                self.assertIn(value, source)

    def test_validation_instructions_cover_non_default_invocations(self):
        root = Path(__file__).resolve().parents[1]
        for name in ("validating-your-spec.md", "using-with-ai-agents.md"):
            instructions = (root / "guides" / name).read_text(encoding="utf-8")
            for option in ("--mode advisory", "--profile legacy", "type: standard"):
                with self.subTest(page=name, option=option):
                    self.assertIn(option, instructions)

    def test_section_default_and_rule_override(self):
        self.assertEqual(rule_kinds("7.1", self.TABLE), ["read", "write"])
        self.assertEqual(rule_kinds("7.2", self.TABLE), ["write"])

    def test_unknown_section_is_an_error(self):
        with self.assertRaises(BuildError):
            rule_kinds("8.1", self.TABLE)

    def test_unknown_kind_name_is_an_error(self):
        with self.assertRaises(BuildError):
            rule_kinds("7.1", {"sections": {"7": ["batch"]}, "rules": {}})

    def test_override_for_a_missing_rule_is_an_error(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "tools").mkdir()
            (root / "tools" / "rule-kinds.json").write_text(
                '{"sections": {"7": ["read", "write"]}, "rules": {"7.9": ["write"]}}', encoding="utf-8")
            table = load_rule_kinds(root)
            with self.assertRaises(BuildError):
                check_kind_overrides(table, {"7.1"})

    def test_collect_page_emits_level_and_kinds(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            page = root / "7-http-status-codes.md"
            lines = [*HINT, heading("7.1", "Reads"), "**[R]** Reads **MUST** use `200`.", "",
                     heading("7.2", "Created"), "**[M]** Creation **MUST** return `201`."]
            page.write_text("\n".join(lines) + "\n", encoding="utf-8")
            info = collect_page(root, page, set(), self.TABLE)
            self.assertEqual([r["level"] for r in info["rules"]], ["MUST", "MUST"])
            self.assertEqual(info["rules"][1]["kinds"], ["write"])
            rendered = render_rules_yaml(info["rules"])
            self.assertIn('  level: MUST\n', rendered)
            self.assertIn('  kinds: ["write"]\n', rendered)
            self.assertNotIn("strengths", rendered)
            all_rules = render_all_rules_md([info])
            self.assertIn(
                "- [7.2 Created](7-http-status-codes.md#72-201-created-with-location) · MUST · write · OpenAPI",
                all_rules,
            )

    def test_collect_page_retains_verification_details_outside_the_index(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            page = root / "7-http-status-codes.md"
            lines = [
                *HINT,
                heading("7.1", "Reads"),
                "<!-- rule-class: R -->",
                "Reads **MUST** use `200`.",
                "",
                "<!-- verification:start -->",
                "**Verification:** Human review",
                "",
                "Confirm the status matches the operation semantics.",
                "<!-- verification:end -->",
            ]
            page.write_text("\n".join(lines) + "\n", encoding="utf-8")
            info = collect_page(root, page, set(), self.TABLE)
            rule = info["rules"][0]
            self.assertEqual(rule["verification_summary"], "Human review")
            self.assertEqual(
                rule["verification_detail"],
                "Confirm the status matches the operation semantics.",
            )
            all_rules = render_all_rules_md([info])
            self.assertIn("- [7.1 Reads](7-http-status-codes.md#71-reads) · MUST · read, write · OpenAPI", all_rules)
            self.assertNotIn("Human review", all_rules)
            self.assertNotIn("| Rule |", all_rules)
            self.assertNotIn("Class legend", all_rules)
            self.assertNotIn("| Class |", all_rules)
            self.assertIn("[Verification details](1-introduction.md#19-rule-enforcement-classes)", all_rules)

    def test_verification_metadata_does_not_change_rules_yaml(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            page = root / "7-http-status-codes.md"
            legacy_lines = [
                *HINT,
                heading("7.1", "Reads"),
                "**[R]** Reads **MUST** use `200`.",
            ]
            page.write_text("\n".join(legacy_lines) + "\n", encoding="utf-8")
            legacy = collect_page(root, page, set(), self.TABLE)["rules"]

            hidden_lines = [
                *HINT,
                heading("7.1", "Reads"),
                "<!-- rule-class: R -->",
                "Reads **MUST** use `200`.",
                "",
                "<!-- verification:start -->",
                "**Verification:** Human review",
                "",
                "The note includes **MUST NOT** but is not normative rule text.",
                "<!-- verification:end -->",
            ]
            page.write_text("\n".join(hidden_lines) + "\n", encoding="utf-8")
            hidden = collect_page(root, page, set(), self.TABLE)["rules"]

            self.assertEqual(render_rules_yaml(hidden), render_rules_yaml(legacy))


def page_text(h1, surface, *body):
    return "\n".join(["---", 'description: "x"', "---", "", f"# {h1}", "",
                      f"**Applies to:** {surface} surface.", "", *body]) + "\n"


class RuleSetTests(unittest.TestCase):
    KINDS_JSON = ('{"sections": {"7": ["read", "write"], "3": ["events"], "16": ["events"]},'
                  ' "rules": {"16.7": ["deployment"]}}')

    def make_book(self, root, extra=None):
        """A small book: one core page with rules, one core page without
        rules, a profile README, and two profile rule pages."""
        files = {
            "tools/rule-kinds.json": self.KINDS_JSON,
            "part-b/7-http-status-codes.md": page_text(
                "7. HTTP status codes", "OpenAPI",
                heading("7.2", "Created"), "", "Creation **MUST** return `201`.", "",
                heading("7.5", "Bad request"), "", "Malformed input **SHOULD** get `400`.", "",
                '## Good practice <a href="#good-practice" id="good-practice"></a>', "",
                "- Servers **MUST** be kind."),
            "part-e/20-conformance-and-validation.md": page_text(
                "20. Conformance and validation", "Universal",
                "Prose only.", "",
                '## Repository conventions <a href="#repository-conventions" id="repository-conventions"></a>', "",
                '### One canonical entrypoint <a href="#one-canonical-entrypoint" id="one-canonical-entrypoint"></a>', "",
                "A repository **MUST** have one."),
            "profile-events/README.md": "---\ndescription: \"Profile.\"\n---\n\n# Draft profile\n\n## 3.1 Not a rule\n",
            "profile-events/3-asyncapi-document-standards.md": page_text(
                "3. AsyncAPI document standards", "AsyncAPI",
                heading("3.2", "AsyncAPI required"), "", "The spec **MUST** use AsyncAPI 3.", "",
                '## Good practice <a href="#good-practice" id="good-practice"></a>', "",
                '### Channel notes <a href="#channel-notes" id="channel-notes"></a>', "",
                "Channels **MUST** be named."),
            "profile-events/16-signed-event-delivery.md": page_text(
                "16. Signed event delivery", "Event-driven",
                heading("16.7", "Replay detectable"), "", "Receivers **MUST** detect replay."),
        }
        files.update(extra or {})
        for rel, text in files.items():
            path = root / rel
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")

    def collect_book(self, extra=None):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.make_book(root, extra)
            return collect(root)

    def test_core_and_profile_are_separate_rule_sets(self):
        (rules, page_infos), (profile_rules, profile_infos) = self.collect_book()
        self.assertEqual([r["id"] for r in rules], ["7.2", "7.5"])
        self.assertEqual([r["id"] for r in profile_rules], ["3.2", "16.7"])
        self.assertEqual([i["page"] for i in page_infos],
                         ["part-b/7-http-status-codes.md",
                          "part-e/20-conformance-and-validation.md"])
        self.assertEqual(page_infos[1]["rules"], [])
        self.assertEqual([i["page"] for i in profile_infos],
                         ["profile-events/3-asyncapi-document-standards.md",
                          "profile-events/16-signed-event-delivery.md"])
        self.assertEqual(profile_rules[0]["surface"], "AsyncAPI")
        self.assertEqual(profile_rules[1]["kinds"], ["deployment"])

    def test_rule_body_ends_at_an_unnumbered_anchored_heading(self):
        (rules, _infos), (profile_rules, _profile_infos) = self.collect_book()
        self.assertEqual(rules[1]["text"], "Malformed input **SHOULD** get `400`.")
        self.assertEqual(rules[1]["level"], "SHOULD")
        self.assertEqual(profile_rules[0]["text"], "The spec **MUST** use AsyncAPI 3.")

    def test_anchored_subheading_inside_a_numbered_rule_is_rejected(self):
        extra = {"part-b/7-http-status-codes.md": page_text(
            "7. HTTP status codes", "OpenAPI",
            heading("7.5", "Bad request"), "", "Malformed input **SHOULD** get `400`.", "",
            '### Problem body <a href="#problem-body" id="problem-body"></a>', "",
            "Servers **MUST** return a problem body.")}
        with self.assertRaisesRegex(
            BuildError,
            r"part-b/7-http-status-codes\.md:13: .*rule 7\.5.*Remove the anchor or move",
        ):
            self.collect_book(extra)

    def test_headings_inside_fenced_code_are_not_headings(self):
        extra = {"part-b/7-http-status-codes.md": page_text(
            "7. HTTP status codes", "OpenAPI",
            heading("7.5", "Bad request"), "", "Malformed input **SHOULD** get `400`.", "",
            "````markdown",
            '### Problem body <a href="#problem-body" id="problem-body"></a>',
            "```",
            heading("7.9", "Not a rule"),
            "````", "",
            "Servers **MAY** add a detail.")}
        (rules, _infos), _profile = self.collect_book(extra)
        self.assertEqual([r["id"] for r in rules], ["7.5"])
        self.assertTrue(rules[0]["text"].endswith("Servers **MAY** add a detail."))

    def test_subheading_whose_href_differs_from_its_id_is_not_a_terminator(self):
        extra = {"part-b/7-http-status-codes.md": page_text(
            "7. HTTP status codes", "OpenAPI",
            heading("7.5", "Bad request"), "", "Malformed input **SHOULD** get `400`.", "",
            '### Odd <a href="#odd" id="other"></a>', "",
            "Servers **MAY** add a detail.")}
        (rules, _infos), _profile = self.collect_book(extra)
        self.assertTrue(rules[0]["text"].endswith("Servers **MAY** add a detail."))

    def test_duplicate_id_across_core_and_profile_is_rejected(self):
        extra = {"profile-events/7-duplicate.md": page_text(
            "7. Duplicate", "AsyncAPI", heading("7.2", "Again"), "", "It **MUST** fail.")}
        with self.assertRaisesRegex(BuildError, "duplicate rule id '7.2'"):
            self.collect_book(extra)

    def test_profile_rule_section_must_match_page_number(self):
        extra = {"profile-events/18-asyncapi-deprecation.md": page_text(
            "18. Deprecation", "AsyncAPI", heading("17.1", "Misplaced"), "", "It **MUST** fail.")}
        with self.assertRaisesRegex(BuildError, "does not match page section number 18"):
            self.collect_book(extra)

    def test_override_for_a_profile_rule_is_not_stale(self):
        check_kind_overrides({"sections": {}, "rules": {"16.7": ["deployment"]}}, {"7.2", "16.7"})

    def test_rules_yaml_lists_both_sets_with_counts(self):
        (rules, _infos), (profile_rules, _profile_infos) = self.collect_book()
        rendered = render_rules_yaml(rules, profile_rules)
        header = "\n".join([
            "guide: GovStack Cross-BB API Design Guide",
            "version: 0.4.0-draft",
            "rule_count: 2",
            "profile_rule_count: 2",
            "rules:",
            '- id: "7.2"',
        ])
        self.assertIn(header, rendered)
        self.assertIn('\nprofile_rules:\n- id: "3.2"\n', rendered)
        self.assertLess(rendered.index('id: "7.5"'), rendered.index("profile_rules:"))
        self.assertIn("  page: profile-events/16-signed-event-delivery.md\n", rendered)

    def test_rules_yaml_with_empty_profile(self):
        (rules, _infos), _profile = self.collect_book()
        rendered = render_rules_yaml(rules, [])
        self.assertIn("profile_rule_count: 0\n", rendered)
        self.assertTrue(rendered.endswith("profile_rules: []\n"))

    def test_all_rules_page_separates_the_profile(self):
        (rules, page_infos), (profile_rules, profile_infos) = self.collect_book()
        rendered = render_all_rules_md(page_infos, profile_infos)
        self.assertIn("2 core rules", rendered)
        self.assertIn("2 rules", rendered)
        self.assertIn("(profile-events/README.md)", rendered)
        self.assertIn("## 7. HTTP status codes\n", rendered)
        self.assertNotIn("20. Conformance and validation", rendered)
        core_at = rendered.index("## 7. HTTP status codes")
        profile_at = rendered.index("## Draft profile")
        self.assertLess(core_at, profile_at)
        self.assertGreater(rendered.index("### 3. AsyncAPI document standards"), profile_at)
        self.assertIn("- [16.7 Replay detectable](profile-events/16-signed-event-delivery.md#167-replay-detectable-signed-material) · MUST · deployment",
                      rendered)
        self.assertNotIn(";", rendered.split("\n## ")[0])

    def intro_of(self, rendered):
        """The visible introduction: from the H1 to the first chapter heading."""
        return rendered.partition("# Rules at a glance\n")[2].partition("\n## ")[0]

    def test_all_rules_intro_lists_mutation_only_rules_from_the_data(self):
        kinds = ('{"sections": {"7": ["read", "write"], "3": ["events"], "16": ["events"]},'
                 ' "rules": {"7.2": ["write"], "16.7": ["deployment"]}}')
        (_rules, page_infos), (_profile, profile_infos) = self.collect_book(
            {"tools/rule-kinds.json": kinds})
        intro = self.intro_of(render_all_rules_md(page_infos, profile_infos))
        self.assertIn("Writes only** · [7.2](", intro)
        self.assertIn("[7.2](part-b/7-http-status-codes.md#72-201-created-with-location)", intro)
        self.assertNotIn("[7.5]", intro)
        self.assertNotIn("in addition to", intro)

    def test_all_rules_intro_omits_the_mutation_list_when_no_rule_is_write_only(self):
        (_rules, page_infos), (_profile, profile_infos) = self.collect_book()
        intro = self.intro_of(render_all_rules_md(page_infos, profile_infos))
        self.assertNotIn("Writes only", intro)

    def test_all_rules_intro_is_for_readers_not_maintainers(self):
        (_rules, page_infos), (_profile, profile_infos) = self.collect_book()
        rendered = render_all_rules_md(page_infos, profile_infos)
        front_matter_end = rendered.index("---\n", 4) + len("---\n")
        self.assertTrue(rendered[front_matter_end:].startswith(
            "\n<!-- generated by tools/build_rules_index.py, do not edit by hand -->\n"))
        intro = self.intro_of(rendered)
        for maintainer_text in ("build_rules_index", "generate-verification", "coverage.yaml",
                                "Do not edit", "--check"):
            with self.subTest(text=maintainer_text):
                self.assertNotIn(maintainer_text, intro)
        self.assertIn("(1-introduction.md#111-which-rules-apply-to-your-api)", intro)
        self.assertIn("(1-introduction.md#19-rule-enforcement-classes)", intro)
        self.assertIn("draft profile", intro)
        self.assertNotIn("\u2014", intro)
        self.assertNotIn(";", intro)

    def test_book_intro_names_the_core_mutation_only_rules(self):
        root = Path(__file__).resolve().parents[1]
        (_rules, page_infos), (_profile, profile_infos) = collect(root)
        intro = self.intro_of(render_all_rules_md(page_infos, profile_infos))
        self.assertIn("56 core rules", intro)
        self.assertIn("36 rules", intro)
        mutation_only = intro.partition("Writes only** · ")[2]
        for rule_id in ("6.4", "7.2", "14.1", "15.1", "15.8"):
            with self.subTest(rule=rule_id):
                self.assertIn(f"[{rule_id}](", mutation_only)

    def test_all_rules_legend_matches_the_introduction_kinds(self):
        (_rules, page_infos), (_profile, profile_infos) = self.collect_book()
        intro = self.intro_of(render_all_rules_md(page_infos, profile_infos))
        for kind in ("read", "write", "events"):
            self.assertIn(f"**{kind}**", intro)
        self.assertNotIn("any HTTP API,", intro)

    def test_informative_rule_level_is_the_word_none(self):
        extra = {"part-b/7-http-status-codes.md": page_text(
            "7. HTTP status codes", "OpenAPI",
            heading("7.2", "Created"), "", "Sparse fieldsets are out of scope.")}
        (_rules, page_infos), (_profile, profile_infos) = self.collect_book(extra)
        rendered = render_all_rules_md(page_infos, profile_infos)
        self.assertIn("- [7.2 Created](part-b/7-http-status-codes.md#72-201-created-with-location) · none · read, write · OpenAPI",
                      rendered)

    def test_single_core_rule_is_singular(self):
        extra = {"part-b/7-http-status-codes.md": page_text(
            "7. HTTP status codes", "OpenAPI",
            heading("7.2", "Created"), "", "Creation **MUST** return `201`.")}
        (_rules, page_infos), _profile = self.collect_book(extra)
        intro = self.intro_of(render_all_rules_md(page_infos))
        self.assertIn("1 core rule.", intro)

    def test_both_indexes_link_the_six_conventions_outside_numbered_rules(self):
        root = Path(__file__).resolve().parents[1]
        (rules, pages), (profile, profile_pages) = collect(root)
        (_, catalogue), (_, overview) = render_targets(root, rules, pages, profile, profile_pages)
        self.assertIn("convention_count: 6\n", catalogue[:800])
        conventions = catalogue.split("\nconventions:\n")[1]
        ids = re.findall(r'^- id: "([^"]+)"', conventions, re.M)
        self.assertEqual(len(set(ids)), 6)
        self.assertIn("functional-requirement-traceability", ids)
        for slug in ids:
            self.assertIn(f"(part-e/20-conformance-and-validation.md#{slug})", overview)

    def test_generated_outputs_are_rules_yaml_and_all_rules_only(self):
        root = Path(__file__).resolve().parents[1]
        (rules, page_infos), (profile_rules, profile_infos) = self.collect_book()
        targets = render_targets(root, rules, page_infos, profile_rules, profile_infos)
        self.assertEqual([path.name for path, _content in targets],
                         ["rules.yaml", "all-rules.md"])


if __name__ == "__main__":
    unittest.main()
