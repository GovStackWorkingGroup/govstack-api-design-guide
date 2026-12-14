---
description: "Choose an OpenAPI version, describe the API and its servers, and identify each operation."
---

# 2. OpenAPI document standards

{% hint style="info" %}
**Intent.** A client developer can identify the API, build a request URL and understand each operation. See the [repository conventions](../part-e/20-conformance-and-validation.md#repository-conventions) for file locations and copies.

**Applies to:** OpenAPI surface. AsyncAPI document-level rules are in [§3](../profile-events/3-asyncapi-document-standards.md) of the draft profile.
{% endhint %}

## 2.1 Use a supported OpenAPI 3.1 version <a href="#21-openapi-31-required" id="21-openapi-31-required"></a>

<!-- rule-class: M -->

The specification **MUST** declare a published OpenAPI 3.1 patch version that the pinned GovStack ruleset supports. Guide and ruleset `0.4.0-draft` support `3.1.0`, `3.1.1` and `3.1.2`. Tools **MUST** treat all three as the same OpenAPI 3.1 feature set.

Specifications **MUST NOT** use OpenAPI 3.0 or earlier. They **MUST NOT** use a later minor version such as 3.2 until a guide and ruleset release explicitly supports it.

Each canonical OpenAPI file and each [example contract](../part-e/20-conformance-and-validation.md#no-divergent-openapi-copies) **MUST** pass `openapi-spec-validator` for its declared patch version, with every local reference resolved.

A referenced JSON Schema fragment **MUST** validate against its declared dialect. A validator **MUST NOT** reject it solely because it is not a standalone OpenAPI document.

<!-- verification:start -->
**Verification:** Partial linter check.

The linter accepts only `openapi` values 3.1.0, 3.1.1 and 3.1.2. It flags other versions, including 3.0 and 3.2, and invalid schema `type` values. In conformance mode it runs the OpenAPI validator on each canonical file and example contract. It reports a missing validator. A reviewer confirms separate validation of custom schema dialects and referenced fragments that are not OpenAPI documents.
<!-- verification:end -->

## 2.5 Identify and describe the API in info <a href="#25-complete-info-block" id="25-complete-info-block"></a>

<!-- rule-class: M -->

The `info` block of each canonical file **MUST** include `title`, `version` (SemVer), and a useful `description`. When a Building Block (BB) publishes [separate files for different interfaces](../part-e/20-conformance-and-validation.md#one-canonical-openapi-entrypoint), each interface has its own `info.version` and release cycle.

The `info` block **SHOULD** include `contact`. If contact details do not belong in the API contract, the repository can identify the maintainer instead.

<!-- verification:start -->
**Verification:** Automated specification check.

The linter flags a missing or empty `title`, `version` or `description` in `info`. It accepts a missing `contact`. It checks version strings against SemVer. Only the base validators in conformance mode reject an unquoted number such as `1.0`. A reviewer checks whether the description is useful.
<!-- verification:end -->

## 2.6 Describe the base URL for each server <a href="#26-meaningful-servers-block" id="26-meaningful-servers-block"></a>

<!-- rule-class: M+R -->

The `servers` block **MUST** contain at least one entry and **MUST** describe the intended base URL pattern. Every non-local server URL **MUST** use `https`. If the path keys include `/v{N}` as [§5.1](../part-b/5-url-structure-and-versioning.md#51-major-version-in-the-path) recommends, the server URL **MUST NOT** repeat it.

Server URLs **MUST NOT** point to `localhost`, personal developer machines, undocumented placeholders or fake production domains. The specification **MUST** label reserved documentation domains as non-production.

Reference specifications without a live implementation **SHOULD** use URL templates with documented variables, such as `https://{gatewayHost}`. The URL **MAY** include a stable routing prefix. Reserved documentation domains such as `example.org` **MAY** appear only as variable defaults or examples.

**Example (informative).** A server URL of `https://{gatewayHost}/registry` and a path of `/v1/households/{householdId}` give the client the path `/registry/v1/households/{householdId}`. The resource hierarchy belongs in the path keys.

See [protected transport](../appendix/proposed-for-cfr.md#protected-transport) for the minimum TLS version and subscriber webhook URLs, and [§15.8](../part-d/15-asynchronous-operations.md#158-per-request-callback-url) for per-request callback URLs.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter flags missing or empty `servers`. It flags URLs that lack `https://`, point to localhost or a loopback address, or repeat a `/vN` segment from a path. A reviewer checks that the URLs are meaningful and do not suggest a fictitious production domain.
<!-- verification:end -->

## 2.7 Identify and describe each operation <a href="#27-complete-operation-metadata" id="27-complete-operation-metadata"></a>

<!-- rule-class: M+R -->

Every operation **MUST** include a stable, non-empty `operationId` and an accurate `description`.

An `operationId` **SHOULD** use a readable camelCase verb and noun, such as `retrieveApplication`. A concise `summary` and at least one useful `tag` **SHOULD** be present when they improve navigation or generated documentation.

<!-- verification:start -->
**Verification:** Automated specification check and semantic review.

The linter checks each operation under `paths` for a non-empty `operationId` and `description`. It accepts missing `summary` and `tags` fields but flags an empty `tags` array. A reviewer checks the description for accuracy and the identifier for stability and readability.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

This advice is optional. Where the linter checks it, it reports at most a warning.

### Vendor the shared common schemas <a href="#vendor-the-shared-common-schemas" id="vendor-the-shared-common-schemas"></a>

The schema-only `govstack-openapi-common.yaml` file provides `Problem`, `ValidationProblem`, `FieldError` and `PageInfo`. If you reuse it, vendor it locally at `api/common/govstack-openapi-common.yaml`, pin its version explicitly, and reference the named schemas instead of copying them. If you do not reuse it, define equivalent schemas locally that satisfy [§11](../part-c/11-errors.md) and [§12](../part-c/12-pagination-filtering-sorting.md).

Define security schemes, parameters, headers, Response Objects, examples and Operation resources locally, because their values and meaning belong to your BB contract and are not part of the shared file. Vendoring matters because GovStack BBs are deployed in air-gapped or limited-connectivity environments where remote `$ref` resolution is unreliable.
