"""Heading anchors shared by the rule index and link checker.

Rule headings can be renamed while their existing public anchors stay stable.
Register those anchors here so both tools continue to reject accidental changes.
Only numbered headings that still exist (core rules, draft profile rules, and
the introduction's 1.x sections) belong here. One line per heading.
"""

import re

PRESERVED_RULE_ANCHORS = {
    "1.9": "19-rule-enforcement-classes",
    "2.1": "21-openapi-31-required",
    "2.5": "25-complete-info-block",
    "2.6": "26-meaningful-servers-block",
    "2.7": "27-complete-operation-metadata",
    "3.1": "31-asyncapi-300-required",
    "3.2": "32-one-canonical-asyncapi-entrypoint",
    "3.3": "33-no-divergent-asyncapi-copies",
    "3.4": "34-passes-an-asyncapi-validator",
    "3.5": "35-complete-asyncapi-info-block",
    "3.6": "36-servers-channels-operations-and-messages",
    "3.7": "37-complete-asyncapi-operation-metadata",
    "3.8": "38-pinned-vendored-asyncapi-components",
    "3.9": "39-json-schema-payload-conventions",
    "4.1": "41-useful-schema-descriptions",
    "4.7": "47-operation-metadata-extensions",
    "5.1": "51-major-version-in-the-path",
    "5.2": "52-plural-noun-resources",
    "5.3": "53-kebab-case-path-segments",
    "5.5": "55-identifiers-as-path-parameters",
    "5.8": "58-actions-as-sub-resources",
    "5.10": "510-standard-unversioned-endpoints",
    "5.11": "511-no-trailing-slash",
    "6.1": "61-get-is-safe-and-idempotent",
    "6.4": "64-patch-uses-a-registered-patch-format",
    "6.6": "66-post-search-for-complex-queries",
    "7.2": "72-201-created-with-location",
    "7.5": "75-400-for-malformed-requests",
    "7.14": "714-all-status-codes-declared",
    "8.4": "84-w3c-trace-context-correlation",
    "8.5": "85-no-new-x--prefixed-headers",
    "8.6": "86-no-personal-data-in-addressable-locations",
    "9.1": "91-json-as-default-media-type",
    "9.2": "92-camelcase-field-names",
    "9.8": "98-forward-compatible-schemas",
    "9.11": "911-single-registered-bb-code",
    "9.12": "912-no-implementation-details-in-the-contract",
    "10.1": "101-opaque-server-generated-identifiers",
    "10.2": "102-rfc-3339-timestamps",
    "10.4": "104-decimal-string-monetary-amounts",
    "10.5": "105-e164-phone-numbers",
    "10.7": "107-binary-uploads-and-base64-payloads",
    "11.1": "111-rfc-9457-problem-details",
    "11.2": "112-stable-http-problem-type-uri",
    "11.4": "114-field-level-errors-array",
    "11.6": "116-transport-neutral-asynchronous-errors",
    "12.1": "121-collections-must-paginate",
    "12.2": "122-cursor-pagination-by-default",
    "12.6": "126-offset-pagination-envelope",
    "12.7": "127-sort-parameter-convention",
    "12.8": "128-simple-equality-filtering",
    "12.10": "1210-sparse-fieldsets-out-of-scope",
    "13.1": "131-default-security-on-every-operation",
    "13.2": "132-oauth-and-oidc-for-citizen-operations",
    "13.3": "133-distinct-scheme-for-bb-to-bb-calls",
    "13.4": "134-namespaced-oauth-scopes",
    "13.5": "135-authorization-is-the-credential-channel",
    "13.6": "136-api-keys-only-for-operational-endpoints",
    "14.1": "141-idempotency-key-on-non-idempotent-posts",
    "15.1": "151-202-with-operation-location",
    "15.8": "158-per-request-callback-url",
    "16.2": "162-cloudevents-envelope-required",
    "16.5": "165-optional-signed-event-delivery",
    "16.6": "166-signature-metadata-when-used",
    "16.7": "167-replay-detectable-signed-material",
    "16.8": "168-separate-experimental-signing-profile",
    "16.9": "169-readiness-for-a-shared-signature-profile",
    "16.11": "1611-subscription-management-interfaces",
    "17.1": "171-send-and-receive-perspective",
    "17.2": "172-stable-logical-channel-ids-and-native-addresses",
    "17.3": "173-no-personal-data-in-channels",
    "17.4": "174-declared-channel-parameters",
    "17.5": "175-no-environment-names-in-addresses",
    "17.6": "176-structured-cloudevents-json-payloads",
    "17.7": "177-shared-cloudevents-envelope-schema",
    "17.8": "178-message-headers-and-idempotency-metadata",
    "17.9": "179-message-localisation-headers",
    "17.10": "1710-security-schemes-cover-every-operation",
    "17.11": "1711-duplicate-delivery-contract",
    "17.12": "1712-ordering-only-when-promised",
    "17.13": "1713-public-delivery-management-capabilities",
    "17.14": "1714-implementation-values-in-protocol-profiles",
    "17.15": "1715-no-universal-delivery-extensions",
    "17.16": "1716-async-rejection-error-messages",
    "17.17": "1717-declared-request-reply-correlation",
    "17.18": "1718-correlated-completion-signals",
    "17.19": "1719-protocol-bindings-where-relevant",
    "17.20": "1720-representative-message-examples",
    "18.1": "181-semver-versioning",
    "18.4": "184-breaking-changes-bump-major-version",
    "18.5": "185-deprecation-and-sunset-headers",
    "18.7": "187-asyncapi-deprecation-metadata",
    "19.4": "194-declare-the-response-language",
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
