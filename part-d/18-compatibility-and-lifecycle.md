---
description: "Rules governing SemVer versioning, the classification of compatible and breaking changes, and deprecation signalling for published API contracts."
---

# 18. Compatibility and lifecycle

{% hint style="info" %}
**Intent.** Specs change without breaking implementers.

**Applies to:** Universal. SemVer and change classification apply to every published contract. Where the major version appears in an HTTP path is set by [§5.1](../part-b/5-url-structure-and-versioning.md#51-major-version-in-the-path). The `Deprecation` and `Sunset` headers in [§18.5](#185-deprecation-and-sunset-headers) are HTTP-specific. Deprecation of AsyncAPI channels, operations and messages is covered by the draft [events profile](../profile-events/18-asyncapi-deprecation.md#187-asyncapi-deprecation-metadata).
{% endhint %}

## 18.1 SemVer versioning <a href="#181-semver-versioning" id="181-semver-versioning"></a>

<!-- rule-class: M -->

`info.version` **MUST** follow SemVer and identify the version of that surface's published contract, not the implementation version. When a surface also exposes a major version in a path, channel, or protocol field, the two **MUST** agree. An implementation may therefore be at `0.16.3` while the contract it serves is at `1.4.0`.

The GovStack Specification Framework (CFR §5.2.2) versions the specification document that contains a BB's requirements. That document version is independent from `info.version`, which versions the API contract. A specification release **SHOULD** record which `info.version` of each surface it ships with, for example in `api/index.yaml` or in the release notes, so that readers can relate the two numbers.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification.

The linter checks that `info.version` is a SemVer string, on both OpenAPI and AsyncAPI documents. A reviewer checks that it identifies the published contract rather than the implementation, and that any other version field agrees. An unquoted number such as `1.0` is not a string, so only the base validators in conformance mode reject it.
<!-- verification:end -->

## 18.4 Breaking changes bump major version <a href="#184-breaking-changes-bump-major-version" id="184-breaking-changes-bump-major-version"></a>

<!-- rule-class: M+R -->

Compatibility **MUST** be evaluated as an existing client communicating with a newer server, separately for input and output. For messaging, the same test **MUST** be applied from publisher to existing consumer for sent messages, and from existing publisher to consumer for received messages. A breaking change **MUST** be released as a new major version. A patch increment **MUST** be limited to a backward-compatible correction that does not add public functionality.

Breaking changes include removing or renaming an endpoint, operation, message, field, or enum value; adding a required request field; rejecting a previously accepted request; widening the type, length, format, or closed-enum values a server may emit beyond the old response schema; ceasing to emit a required response field; changing a success status, media type, default, identifier construction, field presence, pagination or sort behaviour, error-code meaning, idempotency behaviour, security requirement or scope, event meaning, delivery guarantee, or ordering guarantee. Moving a contract component in a way that breaks generated-client references **MUST** also be treated as breaking even when the serialized wire shape is unchanged. Additive syntax **MUST NOT** be called compatible when it changes defaults, pagination boundaries, ordering, authorization, delivery guarantees, or other observable semantics.

A minor increment **MAY** add an endpoint, add an optional request field whose absence preserves the old behaviour, broaden the values accepted in a request, or add a response field that conforming clients ignore under [§9.8](../part-c/9-json-conventions-and-naming.md#98-forward-compatible-schemas). A response enum value **MAY** be added only when the field was declared extensibly under [§9.8](../part-c/9-json-conventions-and-naming.md#98-forward-compatible-schemas).

<!-- verification:start -->
**Verification:** Additional context required for verification. Semantic review is also required.

The linter does not check this rule, because it needs the previously published version to compare against. Run a diff tool such as oasdiff on OpenAPI contracts; a reviewer checks AsyncAPI changes, the semantic cases the rule lists, and behavioural breaks that no schema diff shows.
<!-- verification:end -->

## 18.5 Deprecation and Sunset headers <a href="#185-deprecation-and-sunset-headers" id="185-deprecation-and-sunset-headers"></a>

<!-- rule-class: M+R -->

Deprecated HTTP endpoints **MUST** return a `Deprecation` header per RFC 9745 (a Structured Field date carrying the deprecation timestamp, for example `Deprecation: @1735689600`) and a `Link` with relation `deprecation` pointing to migration documentation. When removal is planned, they **MUST** additionally return a `Sunset` header per RFC 8594; its timestamp **MUST NOT** precede the deprecation timestamp. The GovStack governance process owns the minimum deprecation window and maximum number of concurrent major versions.

An incompatible security correction still follows [§18.4](#184-breaking-changes-bump-major-version). When continued operation presents an unacceptable security risk, the responsible authority determines whether immediate retirement is justified under GovStack governance; the guide sets no requirement to keep an unsafe endpoint running until a replacement major exists. Retirement calls for direct notification to affected operators and migration guidance, with the headers above where the old endpoint still responds. Those headers do not replace operational communication.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

For each operation marked `deprecated`, the linter checks that every 2xx response declares `Deprecation` and `Sunset` headers. It does not check the `Link` header, header values, timestamp order or that the headers are actually returned; a test against a running implementation does.
<!-- verification:end -->

## Note on retrofitting <a href="#note-on-retrofitting" id="note-on-retrofitting"></a>

Bringing an existing BB into conformance with the JSON conventions ([§9.2](../part-c/9-json-conventions-and-naming.md#92-camelcase-field-names), [§10.x](../part-c/10-data-types-and-formats.md)) or the opaque-identifier rule ([§10.1](../part-c/10-data-types-and-formats.md#101-opaque-server-generated-identifiers)) changes the wire contract and is therefore a breaking change under [§18.4](#184-breaking-changes-bump-major-version): it **MUST** be released as a new major version. The transition schedule for existing BBs is governance, not design.
