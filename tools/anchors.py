"""Heading anchors shared by the rule index and link checker.

Rule headings can be renamed while their existing public anchors stay stable.
Register those anchors here so both tools continue to reject accidental changes.
Only numbered headings that still exist (core rules, draft profile rules, and
the introduction's 1.x sections) belong here. One line per heading.
"""

import re

PRESERVED_RULE_ANCHORS = {
    "1.9": "19-rule-enforcement-classes",
    "3.1": "31-asyncapi-300-required",
    "4.1": "41-useful-schema-descriptions",
    "5.8": "58-actions-as-sub-resources",
    "9.2": "92-camelcase-field-names",
    "10.2": "102-rfc-3339-timestamps",
    "10.5": "105-e164-phone-numbers",
    "11.2": "112-stable-http-problem-type-uri",
    "12.8": "128-simple-equality-filtering",
    "12.10": "1210-sparse-fieldsets-out-of-scope",
}

SLUG_KEEP = set("abcdefghijklmnopqrstuvwxyz0123456789-")


def expected_anchor(heading_text):
    """Return a rule's preserved anchor, otherwise its GitHub-style slug."""
    rule = re.match(r"^(\d+\.\d+) ", heading_text)
    if rule and rule.group(1) in PRESERVED_RULE_ANCHORS:
        return PRESERVED_RULE_ANCHORS[rule.group(1)]
    return "".join(
        ch if ch in SLUG_KEEP else "-" if ch == " " else ""
        for ch in heading_text.lower()
    )
