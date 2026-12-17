---
description: "JSON media type, naming of fields, query parameters and enum values, forward-compatible schemas, and the single BB code used across every building block."
---

# 9. JSON conventions and naming

{% hint style="info" %}
**Intent.** Consistent names help clients use different Building Blocks (BBs). Existing BB specifications sometimes mix camelCase, PascalCase, snake_case, and names with spaces in a single API.

**Applies to:** Universal.
{% endhint %}

## 9.1 Use JSON by default in responses <a href="#91-json-as-default-media-type" id="91-json-as-default-media-type"></a>

<!-- rule-class: M+R -->

The default response media type **MUST** be `application/json` unless the resource is binary, a document export, or a document whose defining standard fixes its media type.

For example, an RFC 9727 API catalog uses `application/linkset+json`. A JSON-LD metadata document uses `application/ld+json`.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter flags response `content` with no media type containing `json`. A reviewer checks whether `application/json` is the default and identifies exceptions for binary resources, document exports and media types fixed by a standard.
<!-- verification:end -->

## 9.2 Follow naming conventions for fields, query parameters and enum values <a href="#92-camelcase-field-names" id="92-camelcase-field-names"></a>

<!-- rule-class: M -->

GovStack-owned query parameter names **MUST** use `camelCase`. Start with a lower-case ASCII letter and use only ASCII letters and digits. Names adopted from an external standard keep that standard's spelling under the [exception](#carve-out-from-92).

Other GovStack-owned names **SHOULD** follow the conventions below consistently within each API surface. See the [note on casing](#note-on-92).

| What is named | Convention | Example |
| --- | --- | --- |
| JSON field names in request bodies, response bodies and event payloads | `camelCase`, ASCII letters and digits only, no spaces | `birthDate`, `householdId` |
| Query parameter names (required, see above) | Same as JSON field names | `pageSize` |
| Enum values that name a BB-defined state or category | `SCREAMING_SNAKE_CASE` | `ACTIVE`, `PENDING_REVIEW` |

Enum values whose format is fixed elsewhere keep their defined casing. This applies to the following values.

- Identifiers defined by this guide include event types ([§16.2](../part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required)), sort keys ([§12.7](12-pagination-filtering-sorting.md#127-sort-parameter-convention)), and field-selection names ([§12.10](12-pagination-filtering-sorting.md#1210-sparse-fieldsets-out-of-scope)).
- External codes include BCP 47 language tags and ISO 4217 currency codes ([§10.5](10-data-types-and-formats.md#105-e164-phone-numbers)).
- IANA-registered values include media types and JOSE and COSE algorithm and curve names such as `ES256`, `EdDSA`, and `Ed25519`.

<!-- verification:start -->
**Verification:** Partial linter check.

The linter reports an error for query parameter names outside lower camelCase on operations and path items. It warns when OpenAPI body or AsyncAPI payload property names break camelCase or contain whitespace or non-ASCII characters. For string values in `enum` and `x-extensible-enum` in reusable schemas it reports departures from SCREAMING_SNAKE_CASE as information. It skips path-only enums, conditional tests, restrictions on an already open property, request-only field selection and sort key enums, language tags, reverse-DNS identifiers, media types and listed JOSE and COSE names. The linter cannot identify names from external standards. A reviewer confirms those names and checks other IANA-registered values. A conflicting query parameter name from an external standard needs a declared exception.
<!-- verification:end -->

## 9.8 Allow clients to ignore unknown fields and enum values <a href="#98-forward-compatible-schemas" id="98-forward-compatible-schemas"></a>

<!-- rule-class: M -->

Resource schemas for responses and emitted events **MUST** allow for future additions. The schemas **MUST** let conforming clients safely ignore unknown fields and unknown enum values. These schemas **MUST NOT** rely on `additionalProperties: false` at the top level of a resource body. That restriction would make adding a field a breaking change.

If a field's set of values is expected to grow, the schema **MUST NOT** use a closed OpenAPI `enum` for it. The schema **MUST** use one of two approaches.

- Declare an open `type: string` with `x-extensible-enum` listing the known values.
- Define an explicit fallback member such as `UNKNOWN`. Conforming clients map unrecognised values to that member.

Client code generated from a closed enum often rejects values added later. Adding a value to a closed response enum is a breaking change under [§18.4](../part-d/18-compatibility-and-lifecycle.md#184-breaking-changes-bump-major-version).

Some schemas **MAY** remain closed in the following cases.

- Operation request schemas **MAY** reject unknown fields, including with `additionalProperties: false`. This prevents a misspelled selector or unsupported input from silently changing the meaning of a request.
- A separately governed nested payload **MAY** use a closed schema.
- Truly fixed sets of values, such as fixed ISO codes, **MAY** remain closed enums.
- Request-only field-selection names and sort keys **MAY** use closed enums. Existing clients need not send a newly accepted value. This exception does not apply if the schema also defines data in a response or event.

Requests and responses can therefore use different schemas even when they share fields.

**Client behaviour (informative).** Conforming clients are expected to ignore unknown JSON fields and enum values in responses and events. The schema rules above make this possible, so additions under [§18.4](../part-d/18-compatibility-and-lifecycle.md#184-breaking-changes-bump-major-version) remain compatible.

The representation schema determines how objects and arrays nest. The shallow URL hierarchy recommended in [§5 good practice](../part-b/5-url-structure-and-versioning.md#good-practice) places no limit on JSON nesting. See [§12.1](12-pagination-filtering-sorting.md#121-collections-must-paginate) for the bounds and completeness of embedded arrays.

<!-- verification:start -->
**Verification:** Partial linter check.

The linter flags `additionalProperties: false` at the top level of OpenAPI response bodies. It allows closed request schemas and nested objects. It flags an `x-extensible-enum` that is not an array or appears alongside `enum`. It reports an informational finding for reusable string enums without a fallback such as `UNKNOWN`. A fallback does not make a closed schema accept new values. It skips path-only enums, conditional tests, restrictions on an already open property, request-only field selection and sort key enums. A reviewer checks emitted event schemas and which sets can stay closed. Client tests check that unknown fields and enum values are safe to ignore.
<!-- verification:end -->

## 9.11 Use one registered code for each Building Block <a href="#911-single-registered-bb-code" id="911-single-registered-bb-code"></a>

<!-- rule-class: M+R -->

Every namespace that includes a BB code **MUST** use the same registered code for that BB. BB codes **MUST** match `^[a-z][a-z0-9-]{1,30}$` and **MUST** be unique across the GovStack ecosystem.

This applies to HTTP problem-type URLs ([§11.2](11-errors.md#112-stable-http-problem-type-uri)), OAuth scopes ([§13.4](../part-d/13-authentication-and-authorisation.md#134-namespaced-oauth-scopes)), event types ([§16.2](../part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required)), logical channel IDs ([§17.2](../profile-events/17-asyncapi-channel-rules.md#172-stable-logical-channel-ids-and-native-addresses)), and any transport-neutral asynchronous error code that includes a BB code ([§11.6](../profile-events/11-asynchronous-errors.md#116-transport-neutral-asynchronous-errors)).

Until GovStack publishes a canonical register, codes **SHOULD** be agreed through the API Working Group.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter compares BB codes in OAuth scopes, reverse-DNS event types, logical channel IDs and canonical problem type URIs. It checks the code pattern and consistency within the document. It skips protocol-native addresses. A reviewer checks other namespaces and the agreed BB code. Confirming uniqueness across GovStack requires a register.
<!-- verification:end -->

## 9.12 Keep implementation details out of the API contract <a href="#912-no-implementation-details-in-the-contract" id="912-no-implementation-details-in-the-contract"></a>

<!-- rule-class: R -->

An API contract **SHOULD NOT** expose implementation details. These include database table or column names, internal class or framework names, storage-specific serialisations, and product or platform names.

Integrators can use the same BB specification with different products. A name or structure from one product may have no equivalent in another.

A stable identifier reused from a source system under [§10.1](10-data-types-and-formats.md#101-opaque-server-generated-identifiers) is part of the contract and does not count as an implementation detail. [§11.2](11-errors.md#112-stable-http-problem-type-uri) keeps internal details out of problem responses.

<!-- verification:start -->
**Verification:** Review required.

A reviewer checks names, structures and examples for database table or column names, internal class or framework names, storage-specific identifiers or serialisations, and product or platform names. The linter cannot identify these implementation details.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

This advice is optional. Where the linter checks it, it reports at most a warning.

### Real JSON booleans <a href="#real-json-booleans" id="real-json-booleans"></a>

Declare boolean fields as JSON booleans (`true` and `false`), not as strings such as `"true"` or as the numbers 0 and 1. A typed boolean validates cleanly and maps to the native boolean type in generated client code.

### Explicit nullability <a href="#explicit-nullability" id="explicit-nullability"></a>

Make nullability explicit by listing `"null"` in the field's `type`, as OpenAPI 3.1 does (`type: [string, "null"]`). Do not use the OpenAPI 3.0 `nullable` keyword in an OpenAPI 3.1 document. Clients can then tell a field that may be null from one that is only optional.

### Avoid abbreviations <a href="#avoid-abbreviations" id="avoid-abbreviations"></a>

Prefer `quantity` over `qty`, `address` over `addr` and `message` over `msg`. Full words help integrators who may be unfamiliar with an abbreviation.

### GovStack extension prefix <a href="#govstack-extension-prefix" id="govstack-extension-prefix"></a>

Prefix GovStack-defined specification extensions on OpenAPI and AsyncAPI documents with `x-govstack-`, as in `x-govstack-deprecated` ([§18.7](../profile-events/18-asyncapi-deprecation.md#187-asyncapi-deprecation-metadata)), `x-govstack-api-guide` ([repository conventions](../part-e/20-conformance-and-validation.md#declared-guide-conformance-version)), and `x-govstack-use-case` and `x-govstack-pii` ([§4.7](../part-a/4-documentation-requirements.md#47-operation-metadata-extensions)). The prefix does not create or standardise an extension. Each GovStack extension still needs an explicit schema and a governing rule. An extension owned by one BB can use the more specific prefix `x-govstack-{bb-code}`, where `{bb-code}` is the BB's registered code ([§9.11](#911-single-registered-bb-code)), publish its value schema as a JSON Schema, and cite the BB requirement that governs it. Other `x-govstack-` names remain acceptable.

## Note on 9.2 <a href="#note-on-92" id="note-on-92"></a>

The choice between `camelCase` and `snake_case` matters less than consistency across BBs. For existing published APIs, follow the compatibility rules in [§18](../part-d/18-compatibility-and-lifecycle.md). Avoid renaming fields in place.

## Carve-out from 9.2 <a href="#carve-out-from-92" id="carve-out-from-92"></a>

[§1.7](../1-introduction.md#17-precedence-of-external-standards) governs names from external standards.

Fields imported directly from an external standard keep that standard's spelling. Examples include RFC 9457 error fields (`type`, `title`, `status`, `detail`, `instance`, see [§11.1](11-errors.md#111-rfc-9457-problem-details)) and CloudEvents fields (`specversion`, `id`, `source`, `type`, `time`, `datacontenttype`, `data`, see [§16.2](../part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required)).

CloudEvents extension attributes also follow CloudEvents naming rules because CloudEvents requires lowercase ASCII attribute names. Only fields defined by the imported standard or a CloudEvents extension qualify for this exception to [§9.2](#92-camelcase-field-names).

The HTTP `traceId` extension in [§11.2](11-errors.md#112-stable-http-problem-type-uri), transport-neutral asynchronous error fields in [§11.6](../profile-events/11-asynchronous-errors.md#116-transport-neutral-asynchronous-errors), GovStack-owned transport and application headers, and the contents of event `data` follow [§9.2](#92-camelcase-field-names).

Enum values from an external standard keep its casing. Examples from IANA registries include media types and the JOSE and COSE algorithm and curve names (`ES256`, `EdDSA`, `Ed25519`, `P-256`) that a BB uses to declare which algorithms it accepts.
