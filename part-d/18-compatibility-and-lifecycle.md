---
description: "Rules governing SemVer versioning, the classification of compatible and breaking changes, and deprecation signalling for published API contracts."
---

# 18. Compatibility and lifecycle

{% hint style="info" %}
**Intent.** Client developers can tell which changes require migration and when a deprecated endpoint may stop responding.

**Applies to:** Universal. SemVer and change classification apply to every published contract. Where the major version appears in an HTTP path is set by [§5.1](../part-b/5-url-structure-and-versioning.md#51-major-version-in-the-path). The `Deprecation` and `Sunset` headers in [§18.5](#185-deprecation-and-sunset-headers) are HTTP-specific. Deprecation of AsyncAPI channels, operations and messages is covered by the draft [events profile](../profile-events/18-asyncapi-deprecation.md#187-asyncapi-deprecation-metadata).
{% endhint %}

## 18.1 Use SemVer for each published API contract <a href="#181-semver-versioning" id="181-semver-versioning"></a>

<!-- rule-class: M -->

`info.version` **MUST** follow Semantic Versioning (SemVer) and identify the published API contract for that surface. If a path, channel, or protocol field also gives the major version, it **MUST** match the major version in `info.version`.

The implementation has its own version. For example, implementation `0.16.3` can serve API contract `1.4.0`.

The GovStack Specification Framework (CFR §5.2.2) versions the document containing the Building Block's requirements independently of the API contract. Each specification release **SHOULD** record the `info.version` it includes for each surface, for example in `api/index.yaml` or the release notes. Readers can then match the document version to the API versions.

<!-- verification:start -->
**Verification:** Partial linter check.

The linter checks `info.version` strings against SemVer in OpenAPI and AsyncAPI. Only the base validators in conformance mode reject an unquoted number such as `1.0`. A reviewer checks that the version identifies the published contract and agrees with any other contract version fields.
<!-- verification:end -->

## 18.4 Release breaking changes in a new major version <a href="#184-breaking-changes-bump-major-version" id="184-breaking-changes-bump-major-version"></a>

<!-- rule-class: M+R -->

A breaking change **MUST** have a new major version. A patch release **MUST** contain only a backward-compatible correction that adds no public functionality.

Compatibility **MUST** be assessed for an existing client using a newer server, checking input and output separately. Can the client still send its requests? Can it handle every response the server can now return?

For messaging, the same test **MUST** apply in both directions. For sent messages, check the publisher against an existing consumer. For received messages, check the consumer against an existing publisher.

Breaking changes include the following.

- Removing or renaming an endpoint, operation, message, field, or enum value.
- Adding a required request field or rejecting a previously accepted request.
- Allowing the server to return a type, length, format, or closed-enum value outside the previous response schema. For example, a client that handles every value of a closed enum can fail on a newly added value.
- Omitting a required response field.
- Changing a success status, media type, default, identifier construction, or field presence.
- Changing pagination, sort behaviour, error-code meaning, or idempotency behaviour.
- Changing a security requirement or scope.
- Changing an event's meaning, a delivery guarantee, or an ordering guarantee.

Moving a contract component **MUST** count as breaking if it breaks references in generated clients, even when the serialised data stays the same.

An addition **MUST NOT** be classified as compatible if it changes defaults, pagination boundaries, ordering, authorisation, delivery guarantees, or any other observable behaviour.

A minor increment **MAY** add an endpoint, add an optional request field whose absence preserves the old behaviour, broaden the values accepted in a request, or add a response field that conforming clients ignore under [§9.8](../part-c/9-json-conventions-and-naming.md#98-forward-compatible-schemas).

A minor release **MAY** add a response enum value only if the field was declared extensible under [§9.8](../part-c/9-json-conventions-and-naming.md#98-forward-compatible-schemas).

<!-- verification:start -->
**Verification:** Semantic review with additional evidence.

The linter cannot compare releases. Compare the OpenAPI contract with the previously published version using a tool such as [oasdiff](https://github.com/oasdiff/oasdiff). A reviewer checks AsyncAPI changes, the compatibility cases in this rule and changes in behaviour that a schema comparison cannot reveal.
<!-- verification:end -->

## 18.5 Signal deprecation and planned removal in HTTP headers <a href="#185-deprecation-and-sunset-headers" id="185-deprecation-and-sunset-headers"></a>

<!-- rule-class: M+R -->

A deprecated HTTP endpoint **MUST** return a `Deprecation` header under RFC 9745 and a `Link` with relation `deprecation` pointing to migration documentation. The `Deprecation` value is a Structured Field date giving the deprecation timestamp, for example `Deprecation: @1735689600`.

When removal is planned, the endpoint **MUST** also return a `Sunset` header under RFC 8594. Its timestamp **MUST NOT** precede the deprecation timestamp.

GovStack governance sets the minimum deprecation period and the maximum number of major versions available at once.

An incompatible security correction still follows [§18.4](#184-breaking-changes-bump-major-version). If continued operation poses an unacceptable security risk, the responsible authority decides under GovStack governance whether to retire the endpoint immediately. This guide does not require an unsafe endpoint to stay available until a replacement major version exists.

Retirement calls for direct notification to affected operators and guidance on migration. The headers above still apply if the old endpoint responds. They do not replace direct communication.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

For operations marked `deprecated`, the linter checks every `2xx` response for `Deprecation` and `Sunset`. It flags a missing `Sunset` even when no removal is planned. A reviewer checks removal plans and the migration `Link`. Implementation tests check which headers the server returns, their values and the order of the timestamps.
<!-- verification:end -->

## Note on retrofitting <a href="#note-on-retrofitting" id="note-on-retrofitting"></a>

Bringing an existing BB into conformance with the JSON conventions ([§9.2](../part-c/9-json-conventions-and-naming.md#92-camelcase-field-names), [§10.x](../part-c/10-data-types-and-formats.md)) or the opaque-identifier rule ([§10.1](../part-c/10-data-types-and-formats.md#101-opaque-server-generated-identifiers)) changes the wire contract and is therefore a breaking change under [§18.4](#184-breaking-changes-bump-major-version). It **MUST** be released as a new major version. GovStack governance determines when existing BBs make the transition.

## Good practice <a href="#good-practice" id="good-practice"></a>

This advice is optional. Where the linter checks it, it reports at most a warning.

### Link to changes and migration steps <a href="#link-to-changes-and-migration-steps" id="link-to-changes-and-migration-steps"></a>

For each API version, link to a short changelog in the release notes. List what changed and the steps clients need to take. For a renamed field, give both names and identify the first version that uses the replacement.

For a deprecated endpoint, put the replacement, the deprecation date and any planned removal date in the [migration documentation](#185-deprecation-and-sunset-headers). Clients can then plan the change before they call the endpoint.
