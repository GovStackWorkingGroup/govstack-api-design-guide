---
description: "JSON media type, naming of fields, query parameters and enum values, forward-compatible schemas, and the single BB code used across every building block."
---

# 9. JSON conventions and naming

{% hint style="info" %}
**Intent.** One naming style ecosystem-wide. Existing BB specifications mix camelCase, PascalCase, snake_case, and fields with literal spaces, sometimes within a single BB.

**Applies to:** Universal.
{% endhint %}

## 9.1 JSON as default media type <a href="#91-json-as-default-media-type" id="91-json-as-default-media-type"></a>

<!-- rule-class: M+R -->

Default response media type **MUST** be `application/json` unless the resource is binary, a document export, or a document whose media type is fixed by the standard that defines it, such as `application/linkset+json` for an RFC 9727 API catalog or `application/ld+json` for a JSON-LD metadata document.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter flags a response whose `content` offers no JSON media type; any type containing `json` counts, so it does not check that `application/json` is the default. It also flags binary and export responses, which a reviewer confirms are exceptions.
<!-- verification:end -->

## 9.2 Field, parameter and enum value naming <a href="#92-camelcase-field-names" id="92-camelcase-field-names"></a>

<!-- rule-class: M -->

GovStack-owned names **SHOULD** follow the conventions in this table, consistently within a surface. Names adopted from an external standard retain that standard's spelling (see the [carve-out](#carve-out-from-92)). (See [note below](#note-on-92) on the choice of casing.)

| What is named | Convention | Example |
| --- | --- | --- |
| JSON field names in request bodies, response bodies and event payloads | `camelCase`, ASCII letters and digits only, no spaces | `birthDate`, `householdId` |
| Query parameter names | Same as JSON field names | `pageSize` |
| Enum values that name a BB-defined state or category | `SCREAMING_SNAKE_CASE` | `ACTIVE`, `PENDING_REVIEW` |

Enum values whose form is fixed elsewhere are outside the enum convention and retain the casing their own definition gives them: identifiers built to a shape the guide defines (event types per [§16.2](../part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required), sort keys per [§12.7](12-pagination-filtering-sorting.md#127-sort-parameter-convention), field-selection names per [§12.10](12-pagination-filtering-sorting.md#1210-sparse-fieldsets-out-of-scope)), codes drawn from an external standard (BCP 47 language tags and ISO 4217 currency codes per [§10.5](10-data-types-and-formats.md#105-e164-phone-numbers)), and values registered in an IANA registry, including JOSE and COSE algorithm and curve names such as `ES256`, `EdDSA`, and `Ed25519`, and media types.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification.

The linter checks that property names in OpenAPI body schemas and AsyncAPI message payloads are camelCase and contain no whitespace or non-ASCII characters, and that query parameter names on operations and path items are lower camelCase. It reports, as an information-level finding, string enum values in reusable schemas that are not SCREAMING_SNAKE_CASE, skipping language tags, reverse-DNS identifiers, media types and listed JOSE and COSE names. It cannot tell GovStack-owned fields from fields adopted from an external standard, so it flags both; a reviewer confirms those exceptions and checks other IANA-registered enum values.
<!-- verification:end -->

## 9.8 Forward-compatible schemas <a href="#98-forward-compatible-schemas" id="98-forward-compatible-schemas"></a>

<!-- rule-class: M -->

Resource schemas delivered to consumers in responses or emitted events **MUST** be designed for forward-compatibility: unknown fields and unknown enum values **MUST** be safely ignorable by conforming clients. These schemas **MUST NOT** rely on `additionalProperties: false` at the top level of resource bodies, since that prevents adding fields without a breaking change.

Fields whose value set is expected to grow **MUST NOT** be declared as a closed OpenAPI `enum`, because client code generated from a closed enum typically rejects values added later, which would make the "adding enum values is non-breaking" guarantee of [§18.4](../part-d/18-compatibility-and-lifecycle.md#184-breaking-changes-bump-major-version) false in practice. Such fields **MUST** either be declared as an open `type: string` annotated with `x-extensible-enum` (carrying the known values), or define an explicit fallback member (e.g., `UNKNOWN`) that conforming clients map unrecognised values to.

Some schemas **MAY** stay closed:

- Operation request schemas **MAY** reject unknown fields, including with `additionalProperties: false`, so misspelled selectors or unsupported operation inputs do not silently change request meaning.
- A separately governed nested payload **MAY** use a closed schema.
- Truly fixed value sets (e.g., ISO-defined codes) **MAY** remain closed enums.
- Request-only field-selection and sort-key vocabularies **MAY** use closed enums: adding an accepted input value does not require an existing client to send it. This exemption does not apply to a schema also emitted in a response or event, where consumers still need the forward-compatible handling above.

The request and response contracts can therefore use different schemas even when some fields are shared.

(informative) Conforming clients are expected to ignore unknown JSON fields and unknown enum values in responses and events. This reader expectation is what makes additive changes under [§18.4](../part-d/18-compatibility-and-lifecycle.md#184-breaking-changes-bump-major-version) non-breaking. The schema constraints above are what make it possible.

Nested objects and arrays follow the representation schema. The shallow URL hierarchy recommended by [§5 good practice](../part-b/5-url-structure-and-versioning.md#good-practice) does not limit JSON nesting; the bounds and completeness of embedded arrays follow [§12.1](12-pagination-filtering-sorting.md#121-collections-must-paginate).

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification.

The linter flags an OpenAPI response body schema that sets `additionalProperties: false` at its top level; closed request schemas and nested objects pass. It reports, as an information-level finding, string enums in reusable schemas with neither `x-extensible-enum` nor a fallback member such as `UNKNOWN`. A reviewer checks emitted event schemas, that clients can ignore unknown enum values, and whether a flagged fixed value set is acceptable.
<!-- verification:end -->

## 9.11 Single registered BB code <a href="#911-single-registered-bb-code" id="911-single-registered-bb-code"></a>

<!-- rule-class: M+R -->

Every namespace that embeds a BB code (HTTP problem-type URLs [§11.2](11-errors.md#112-stable-http-problem-type-uri), OAuth scopes [§13.4](../part-d/13-authentication-and-authorisation.md#134-namespaced-oauth-scopes), event types [§16.2](../part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required), logical channel IDs [§17.2](../profile-events/17-asyncapi-channel-rules.md#172-stable-logical-channel-ids-and-native-addresses), and any transport-neutral asynchronous error code that embeds one [§11.6](../profile-events/11-asynchronous-errors.md#116-transport-neutral-asynchronous-errors)) **MUST** use the BB's single registered code, identically in all of them. BB codes **MUST** match `^[a-z][a-z0-9-]{1,30}$` and **MUST** be unique across the ecosystem.

Until GovStack publishes a canonical register, codes **SHOULD** be agreed through the API Working Group.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter extracts BB codes from OAuth scopes, reverse-DNS identifiers and problem-type URIs, and checks each matches the code pattern and that the document uses one code throughout. Ecosystem-wide uniqueness needs a register, and a reviewer checks the rest.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

The points below are advice, not rules. They carry no conformance weight. Where the linter has a check for one of them, it reports at most a warning.

### Real JSON booleans <a href="#real-json-booleans" id="real-json-booleans"></a>

Declare boolean fields as JSON booleans (`true` and `false`), not as strings such as `"true"` or as the numbers 0 and 1. A typed boolean validates cleanly and maps to the native boolean type in generated client code.

### Explicit nullability <a href="#explicit-nullability" id="explicit-nullability"></a>

Make nullability explicit by listing `"null"` in the field's `type`, as OpenAPI 3.1 does (`type: [string, "null"]`). Do not use the OpenAPI 3.0 `nullable` keyword in an OpenAPI 3.1 document. Clients can then tell a field that may be null from one that is only optional.

### Avoid abbreviations <a href="#avoid-abbreviations" id="avoid-abbreviations"></a>

Spell names out in full: prefer `quantity` over `qty`, `address` over `addr` and `message` over `msg`. Full words read the same to every integrator, whatever their first language.

### GovStack extension prefix <a href="#govstack-extension-prefix" id="govstack-extension-prefix"></a>

Prefix GovStack-defined specification extensions on OpenAPI and AsyncAPI documents with `x-govstack-`, as in `x-govstack-deprecated` ([§18.7](../profile-events/18-asyncapi-deprecation.md#187-asyncapi-deprecation-metadata)), `x-govstack-api-guide` ([repository conventions](../part-e/20-conformance-and-validation.md#declared-guide-conformance-version)), and `x-govstack-use-case` and `x-govstack-pii` ([§4.7](../part-a/4-documentation-requirements.md#47-operation-metadata-extensions)). The prefix does not create or standardise an extension. Each GovStack extension still needs an explicit schema and a governing rule. An extension owned by one BB can use the more specific prefix `x-govstack-{bb-code}`, where `{bb-code}` is the BB's registered code ([§9.11](#911-single-registered-bb-code)), publish its value schema as a JSON Schema, and cite the BB requirement that governs it. Other `x-govstack-` names remain acceptable.

## Note on 9.2 <a href="#note-on-92" id="note-on-92"></a>

`camelCase` aligns with OAuth/OIDC, OpenID Federation, JSON:API, and the majority of public REST APIs. `snake_case` would align with the Python ecosystem. Either is defensible; consistency across BBs is what matters most. Existing published surfaces follow the compatibility rules in [§18](../part-d/18-compatibility-and-lifecycle.md) rather than renaming fields in place.

## Carve-out from 9.2 <a href="#carve-out-from-92" id="carve-out-from-92"></a>

(Per [§1.7](../1-introduction.md#17-precedence-of-external-standards).)

Fields imported wholesale from an external standard retain that standard's naming. The known cases are RFC 9457 error fields (`type`, `title`, `status`, `detail`, `instance`; see [§11.1](11-errors.md#111-rfc-9457-problem-details)) and CloudEvents fields (`specversion`, `id`, `source`, `type`, `time`, `datacontenttype`, `data`; see [§16.2](../part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required)). CloudEvents extension attributes also follow CloudEvents naming rules, not [§9.2](#92-camelcase-field-names), because CloudEvents requires lowercase ASCII attribute names. The carve-out applies only to fields defined by the imported standard or by a CloudEvents extension. The HTTP `traceId` extension in [§11.2](11-errors.md#112-stable-http-problem-type-uri), transport-neutral asynchronous error fields in [§11.6](../profile-events/11-asynchronous-errors.md#116-transport-neutral-asynchronous-errors), GovStack-owned transport/application headers, and the contents of event `data` follow [§9.2](#92-camelcase-field-names).

Enum values defined by an external standard retain that standard's casing. The known cases are values drawn from an IANA registry: JOSE and COSE algorithm and curve names (`ES256`, `EdDSA`, `Ed25519`, `P-256`) where a BB declares the algorithms it accepts, and media types.
