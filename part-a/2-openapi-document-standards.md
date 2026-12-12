---
description: "Rules governing the canonical OpenAPI document: version and validation, info and servers metadata, operation metadata, and advice on reusing the shared schema file."
---

# 2. OpenAPI document standards

{% hint style="info" %}
**Intent.** Every OpenAPI surface is a valid OpenAPI 3.1 document that tells an implementer what the API is, where it is deployed and what each operation does. Where the canonical file lives and how divergent copies are avoided are [repository conventions](../part-e/20-conformance-and-validation.md#repository-conventions).

**Applies to:** OpenAPI surface. AsyncAPI document-level rules are in [§3](../profile-events/3-asyncapi-document-standards.md) of the draft profile.
{% endhint %}

## 2.1 OpenAPI 3.1 required <a href="#21-openapi-31-required" id="21-openapi-31-required"></a>

<!-- rule-class: M -->

The spec **MUST** declare an explicit, published OpenAPI 3.1 patch version qualified by the pinned GovStack ruleset. Guide and ruleset version `0.4.0-draft` qualify `openapi: 3.1.0`, `3.1.1`, and `3.1.2`. Tooling **MUST** treat those patches as the same OAS 3.1 feature set. OpenAPI 3.0 and earlier **MUST NOT** be used. A later OpenAPI minor version, including 3.2, **MUST NOT** be used until a GovStack guide and ruleset version explicitly qualifies it.

Every canonical OpenAPI entrypoint and every OpenAPI example contract (an OpenAPI document under `api/examples/` that declares operations, see the [repository conventions](../part-e/20-conformance-and-validation.md#no-divergent-openapi-copies)) **MUST** pass `openapi-spec-validator` for its declared OpenAPI 3.1 patch version, with every local reference resolved. A referenced JSON Schema fragment **MUST** validate against its own declared dialect and **MUST NOT** be rejected merely because it is not a standalone OpenAPI document.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification.

The linter flags any `openapi` value other than 3.1.0, 3.1.1 or 3.1.2, which also rejects OpenAPI 3.0 and later minor versions such as 3.2, and flags invalid `type` values in OpenAPI schemas. In conformance mode it runs the OpenAPI base validator on each canonical file and example contract, and reports a missing validator as a finding. It does not separately validate referenced schema fragments that are not OpenAPI documents, and schemas in custom dialects need their own validator. A reviewer confirms such fragments are validated.
<!-- verification:end -->

## 2.5 Complete info block <a href="#25-complete-info-block" id="25-complete-info-block"></a>

<!-- rule-class: M -->

The `info` block of each canonical file **MUST** include `title`, `version` (SemVer), and a useful `description`. Where a BB ships per-surface canonical files ([repository conventions](../part-e/20-conformance-and-validation.md#one-canonical-openapi-entrypoint)), each surface carries its own `info.version` and versions independently.

The info block **SHOULD** include `contact`; repository governance may supply the maintainer contact when it does not belong in the API contract.

<!-- verification:start -->
**Verification:** Automated specification check.

The linter flags a missing or empty `title`, `version` or `description` in `info`, and a `version` that is not a SemVer string. A reviewer judges whether the description is useful. A missing `contact` is not flagged. An unquoted number such as `1.0` is not a string, so only the base validators in conformance mode reject it.
<!-- verification:end -->

## 2.6 Meaningful servers block <a href="#26-meaningful-servers-block" id="26-meaningful-servers-block"></a>

<!-- rule-class: M+R -->

The `servers` block **MUST** be non-empty and **MUST** describe the intended deployment base URL pattern for the API. Every non-local server URL **MUST** use `https`. When an OpenAPI path key includes `/v{N}` as recommended by [§5.1](../part-b/5-url-structure-and-versioning.md#51-major-version-in-the-path), a server URL **MUST NOT** repeat that version segment. Server URLs **MUST NOT** point to `localhost`, personal developer machines, undocumented placeholders, or fake production domains. Reserved documentation domains **MUST** be labelled as non-production.

Reference specifications that are not tied to a live implementation **SHOULD** use parameterised template URLs with documented variables (for example, `https://{gatewayHost}`). A stable deployment routing prefix **MAY** be included, such as `https://{gatewayHost}/registry`. The API's resource hierarchy belongs in its path keys: that server combined with `/v1/households/{householdId}` produces `/registry/v1/households/{householdId}`. Reserved documentation domains (for example, `example.org`) **MAY** be used only as variable defaults or examples.

Run-time transport protection, including the minimum TLS version and `https` for subscriber webhook endpoints, is specified outside this guide ([proposed for the CFR](../appendix/proposed-for-cfr.md#protected-transport)). Per-request callback URLs are covered by [§15.8](../part-d/15-asynchronous-operations.md#158-per-request-callback-url).

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter flags missing or empty `servers`, URLs that are not `https://` or name localhost or a loopback address, and a `/vN` segment repeated from the path keys. A reviewer judges whether the URLs are meaningful and not fake production domains.
<!-- verification:end -->

## 2.7 Complete operation metadata <a href="#27-complete-operation-metadata" id="27-complete-operation-metadata"></a>

<!-- rule-class: M+R -->

Every operation **MUST** include a stable, non-empty `operationId` and an accurate `description`.

An `operationId` **SHOULD** use a readable camelCase verb-noun form. A concise `summary` and at least one useful `tag` **SHOULD** be present when they improve navigation or generated documentation.

<!-- verification:start -->
**Verification:** Automated specification check. Semantic review is also required.

The linter flags any operation under `paths` without a non-empty `operationId` and `description`. A reviewer checks that the description is accurate and the identifier is stable and readable. A missing `summary` or `tags` is not flagged, but an empty `tags` array is.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

The points below are advice, not rules. They carry no conformance weight. Where the linter has a check for one of them, it reports at most a warning.

### Vendor the shared common schemas <a href="#vendor-the-shared-common-schemas" id="vendor-the-shared-common-schemas"></a>

The schema-only `govstack-openapi-common.yaml` file provides `Problem`, `ValidationProblem`, `FieldError` and `PageInfo`. If you reuse it, vendor it locally at `api/common/govstack-openapi-common.yaml`, pin its version explicitly, and reference the named schemas instead of copying them. If you do not reuse it, define equivalent schemas locally that satisfy [§11](../part-c/11-errors.md) and [§12](../part-c/12-pagination-filtering-sorting.md). Define security schemes, parameters, headers, Response Objects, examples and Operation resources locally, because their values and meaning belong to your BB contract and are not part of the shared file. Vendoring matters because GovStack BBs are deployed in air-gapped or limited-connectivity environments where remote `$ref` resolution is unreliable.
