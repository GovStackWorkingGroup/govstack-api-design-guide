---
description: "A pre-submission checklist of the core rules, the repository conventions, and selected draft profile rules, each item linked to the rule it comes from."
---

# Spec editor checklist

Use this as a review aid before you submit a BB specification. Each item links to the rule it comes from. Read that rule when an item is unclear: this list does not replace the guide. **SHOULD** items keep their strength, and an item that starts with "if" or "where" applies only when its condition holds. The "Applies to" column of [Rules at a glance](../all-rules.md) shows which rules apply to your surface.

## Core rules

These items cover every core rule.

### The OpenAPI document

- [ ] The file declares a qualified OpenAPI 3.1 patch (`3.1.0`, `3.1.1` or `3.1.2` for guide and ruleset `0.4.0-draft`) and passes `openapi-spec-validator` with every reference resolved. ([2.1](../part-a/2-openapi-document-standards.md#21-openapi-31-required))
- [ ] `info` has `title`, a SemVer `version` and a useful `description`. `contact` is recommended. ([2.5](../part-a/2-openapi-document-standards.md#25-complete-info-block))
- [ ] `servers` is not empty and describes the intended base URL pattern. Every non-local URL uses HTTPS. No `localhost`, personal machines or fake production domains, and no version segment repeated from the path keys. ([2.6](../part-a/2-openapi-document-standards.md#26-meaningful-servers-block))
- [ ] Every operation has a stable `operationId` and an accurate `description`. A `summary` and tags are recommended. ([2.7](../part-a/2-openapi-document-standards.md#27-complete-operation-metadata))
- [ ] Schemas whose meaning is not clear from their name and structure have a `description`. Enum values that are not self-explanatory are documented. Every operation `description` says what it actually does. Representative request and response examples are recommended. ([4.1](../part-a/4-documentation-requirements.md#41-useful-schema-descriptions))
- [ ] Where you use `x-govstack-use-case` or `x-govstack-pii`, they have the fixed shape. ([4.7](../part-a/4-documentation-requirements.md#47-operation-metadata-extensions))

### Paths and methods

- [ ] The HTTP surface shows its major version unambiguously. `/v{N}/...` in each path key is recommended for new GovStack resource APIs. ([5.1](../part-b/5-url-structure-and-versioning.md#51-major-version-in-the-path))
- [ ] Resource paths use plural nouns and CRUD paths contain no verbs (SHOULD). ([5.2](../part-b/5-url-structure-and-versioning.md#52-plural-noun-resources))
- [ ] Multi-word literal path segments use kebab-case (SHOULD). ([5.3](../part-b/5-url-structure-and-versioning.md#53-kebab-case-path-segments))
- [ ] Resource identifiers are path parameters, not query parameters. ([5.5](../part-b/5-url-structure-and-versioning.md#55-identifiers-as-path-parameters))
- [ ] Operations that are not CRUD are action sub-resources such as `POST /v1/events/{eventId}/cancel`. No colon custom methods. An action name used on a collection cannot be a valid identifier in it. ([5.8](../part-b/5-url-structure-and-versioning.md#58-actions-as-sub-resources))
- [ ] Only the standard unversioned endpoints (`/.well-known/`, `/health`, `/ready`) sit outside the versioned surface, and none of them hides a business resource. ([5.10](../part-b/5-url-structure-and-versioning.md#510-standard-unversioned-endpoints))
- [ ] `GET` is safe and idempotent and carries no request body. ([6.1](../part-b/6-http-methods.md#61-get-is-safe-and-idempotent))
- [ ] `PATCH` uses a registered patch media type, documents its semantics, and declares `415` for other media types. JSON Merge Patch is the recommended default. ([6.4](../part-b/6-http-methods.md#64-patch-uses-a-registered-patch-format))
- [ ] A read that uses `POST` (search or lookup) is an action sub-resource and returns `200`, not `201`. ([6.6](../part-b/6-http-methods.md#66-post-search-for-complex-queries))

### Status codes and headers

- [ ] A creation that completes during the request returns `201` with `Location`. Work only accepted for later returns `202`, never `201`. ([7.2](../part-b/7-http-status-codes.md#72-201-created-with-location))
- [ ] Operations that take input declare `400`. `422` is recommended for well-formed requests that fail semantic validation. ([7.5](../part-b/7-http-status-codes.md#75-400-for-malformed-requests))
- [ ] Every operation declares every status code it can return, never only `200`. Success bodies have a media type and schema. `401` carries `WWW-Authenticate`. `403`, `404` and `500` are declared where the table in the rule says. `default` covers only otherwise unspecified errors. ([7.14](../part-b/7-http-status-codes.md#714-all-status-codes-declared))
- [ ] Cross-service HTTP operations declare `traceparent`. `tracestate` is optional and carries no personal data. ([8.4](../part-b/8-headers.md#84-w3c-trace-context-correlation))
- [ ] No new header uses the `X-` prefix. Cross-BB headers use `GovStack-`, and business identifiers, callback URLs and personal data stay out of custom headers (SHOULD). ([8.5](../part-b/8-headers.md#85-no-new-x--prefixed-headers))
- [ ] No personal data in path segments, query parameters or header values. ([8.6](../part-b/8-headers.md#86-no-personal-data-in-addressable-locations))

### Data

- [ ] Responses default to `application/json`, unless the resource is binary, a document export, or has a media type fixed by its standard. ([9.1](../part-c/9-json-conventions-and-naming.md#91-json-as-default-media-type))
- [ ] GovStack-owned JSON fields and query parameters use `camelCase`, and BB-defined enum values use `SCREAMING_SNAKE_CASE` (SHOULD). Names from an external standard keep their spelling. ([9.2](../part-c/9-json-conventions-and-naming.md#92-camelcase-field-names))
- [ ] Response and event schemas let clients ignore unknown fields and enum values. No top-level `additionalProperties: false` on resource bodies, and no closed `enum` for a value set that will grow. ([9.8](../part-c/9-json-conventions-and-naming.md#98-forward-compatible-schemas))
- [ ] Every namespace that embeds a BB code (problem types, scopes, event types) uses the BB's single registered code. ([9.11](../part-c/9-json-conventions-and-naming.md#911-single-registered-bb-code))
- [ ] Identifiers are strings, unique in their scope, URL-safe when used in URLs, and opaque to clients. New identifiers are recommended to be server-generated UUIDs. ([10.1](../part-c/10-data-types-and-formats.md#101-opaque-server-generated-identifiers))
- [ ] Timestamps are RFC 3339 `date-time` in UTC with `Z`. Calendar dates are RFC 3339 `date`. ([10.2](../part-c/10-data-types-and-formats.md#102-rfc-3339-timestamps))
- [ ] Money is `{ amount: string (decimal), currency: string (ISO 4217) }`, never a float. ([10.4](../part-c/10-data-types-and-formats.md#104-decimal-string-monetary-amounts))
- [ ] Phone numbers use E.164, email addresses declare `format: email`, and country, language and currency codes use ISO 3166-1 alpha-2, BCP 47 and ISO 4217. ([10.5](../part-c/10-data-types-and-formats.md#105-e164-phone-numbers))
- [ ] Large binary uploads use `multipart/form-data` or a binary endpoint. Base64 fields declare `contentEncoding: base64` and a size limit. ([10.7](../part-c/10-data-types-and-formats.md#107-binary-uploads-and-base64-payloads))

### Errors

- [ ] `4xx` and `5xx` responses declare `application/problem+json` (RFC 9457), except where HTTP forbids content, such as `HEAD`. ([11.1](../part-c/11-errors.md#111-rfc-9457-problem-details))
- [ ] Every problem has `type`, `title`, `status` and `traceId`. `type` is `https://govstack.global/problems/{bb-code}/{problem-slug}` and is the only machine identifier, apart from the optional mirrored `code`. No `timestamp`. ([11.2](../part-c/11-errors.md#112-stable-http-problem-type-uri))
- [ ] Field validation errors are all listed in an `errors` array, each with `pointer` and `message`, and no field-level `code`. ([11.4](../part-c/11-errors.md#114-field-level-errors-array))

### Collections

- [ ] Collection endpoints paginate, unless the specification fixes their size with `maxItems`. ([12.1](../part-c/12-pagination-filtering-sorting.md#121-collections-must-paginate))
- [ ] Pagination is cursor-based by default, with `pageSize` (documented default and maximum) and an opaque `cursor`. The envelope is `{ items, pageInfo: { nextCursor, total? } }`, and `nextCursor` is `null` on the last page. ([12.2](../part-c/12-pagination-filtering-sorting.md#122-cursor-pagination-by-default))
- [ ] Where an operation uses offset pagination, its envelope is `{ items, offset, limit, total? }`. ([12.6](../part-c/12-pagination-filtering-sorting.md#126-offset-pagination-envelope))
- [ ] Where you support sorting, the parameter, fields, direction, default order and tie-breaker are documented. `sort` with `-field` for descending is the recommended default. ([12.7](../part-c/12-pagination-filtering-sorting.md#127-sort-parameter-convention))
- [ ] A filter that carries personal data uses a body-based search, with pagination controls in the body and the matching envelope. ([12.8](../part-c/12-pagination-filtering-sorting.md#128-simple-equality-filtering))
- [ ] `fields` is used only for top-level field selection, with the fixed shape the rule gives. ([12.10](../part-c/12-pagination-filtering-sorting.md#1210-sparse-fieldsets-out-of-scope))

### Security

- [ ] A security scheme is declared and applies to every operation by default. Per-operation overrides are explicit. ([13.1](../part-d/13-authentication-and-authorisation.md#131-default-security-on-every-operation))
- [ ] Citizen-facing operations declare OAuth 2.0 backed by OpenID Connect, or a documented resource-server bearer scheme. ([13.2](../part-d/13-authentication-and-authorisation.md#132-oauth-and-oidc-for-citizen-operations))
- [ ] BB-to-BB operations declare a distinct service-to-service scheme: mutual TLS or OAuth client credentials. ([13.3](../part-d/13-authentication-and-authorisation.md#133-distinct-scheme-for-bb-to-bb-calls))
- [ ] OAuth scopes are documented per operation and namespaced to the BB, or the required token claims are documented instead. ([13.4](../part-d/13-authentication-and-authorisation.md#134-namespaced-oauth-scopes))
- [ ] HTTP tokens travel in `Authorization`, never in paths, query parameters, cookies or fragments. ([13.5](../part-d/13-authentication-and-authorisation.md#135-authorization-is-the-credential-channel))
- [ ] API keys are not declared on operations that read or write personal data. ([13.6](../part-d/13-authentication-and-authorisation.md#136-api-keys-only-for-operational-endpoints))

### Retries and long-running work

- [ ] Non-idempotent `POST` operations require and accept an `Idempotency-Key` header with documented syntax and maximum length, unless the design is naturally idempotent. Documenting the replay window is recommended. ([14.1](../part-d/14-idempotency.md#141-idempotency-key-on-non-idempotent-posts))
- [ ] Work accepted but not completed returns `202` with a `Location` to an Operation resource and its current representation, using a local schema. ([15.1](../part-d/15-asynchronous-operations.md#151-202-with-operation-location))
- [ ] Where an operation accepts a per-request callback, the URL is an `https` `callbackUrl` body property, described with an OpenAPI `callbacks` object. ([15.8](../part-d/15-asynchronous-operations.md#158-per-request-callback-url))

### Events delivered over HTTP

- [ ] Webhooks are documented as OpenAPI `webhooks` entries. Events use the CloudEvents v1.0.2 structured JSON envelope with a stable `source` and a stable `type` that includes the BB code and no major version. ([16.2](../part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required))
- [ ] Where the BB manages subscriptions in its public API, it exposes documented create, list and delete interfaces. ([16.11](../part-d/16-cloudevents-and-webhooks.md#1611-subscription-management-interfaces))

### Versions and lifecycle

- [ ] `info.version` is SemVer, versions the contract (not the implementation), and agrees with any major version in a path. ([18.1](../part-d/18-compatibility-and-lifecycle.md#181-semver-versioning))
- [ ] Breaking changes go into a new major version. Additive changes stay within the major version. ([18.4](../part-d/18-compatibility-and-lifecycle.md#184-breaking-changes-bump-major-version))
- [ ] Deprecated endpoints return `Deprecation` and a `Link` to migration documentation, plus `Sunset` when removal is planned. ([18.5](../part-d/18-compatibility-and-lifecycle.md#185-deprecation-and-sunset-headers))
- [ ] The specification declares its default response language. Localised responses use `Accept-Language` and `Content-Language`, and declare `Vary: Accept-Language` when cacheable. ([19.4](../part-e/19-localisation.md#194-declare-the-response-language))

## Repository conventions

The [repository conventions](../part-e/20-conformance-and-validation.md#repository-conventions) are not API design rules, but conformance requires them.

- [ ] The canonical OpenAPI file is at `api/openapi.yaml` or listed in `api/index.yaml`. No `api/swagger.yaml` or `api/swagger.json` is treated as canonical. ([One canonical OpenAPI entrypoint](../part-e/20-conformance-and-validation.md#one-canonical-openapi-entrypoint))
- [ ] No divergent copies of the contract elsewhere in the repository. Documentation snippets load from the canonical file. ([No divergent OpenAPI copies](../part-e/20-conformance-and-validation.md#no-divergent-openapi-copies))
- [ ] Where the default paths are not enough, `api/index.yaml` lists every surface, or declares `noApi: true` with a reason. ([API surface inventory](../part-e/20-conformance-and-validation.md#api-surface-inventory))
- [ ] `api/coverage.yaml` lists exactly the active REQUIRED and RECOMMENDED requirements, each with one valid disposition. A `planned` entry records a gap and prevents full conformance. ([Functional-requirement traceability](../part-e/20-conformance-and-validation.md#functional-requirement-traceability))
- [ ] CI runs the GovStack Spectral ruleset version that the specification declares. ([Passes the GovStack Spectral ruleset](../part-e/20-conformance-and-validation.md#passes-the-govstack-spectral-ruleset))
- [ ] `info.x-govstack-api-guide` pins `version` and `rulesetVersion` to `0.4.0-draft`. Every exception names a core or draft profile rule, not a repository convention, has all seven fields (`rule`, `scope`, `rationale`, `record`, `reviewedBy`, `reviewedAt` and `expiresAt`), and has been accepted in review. ([Declared guide conformance version](../part-e/20-conformance-and-validation.md#declared-guide-conformance-version))

## Draft profile: only if you publish broker events or sign deliveries

Skip this section unless your BB publishes an AsyncAPI document or signs event deliveries. It lists only some of the profile's rules: read the [draft profile](../profile-events/README.md) pages for the full set.

- [ ] The AsyncAPI file declares a qualified AsyncAPI 3 version, sits at `api/asyncapi.yaml` or is listed in `api/index.yaml`, and passes an AsyncAPI validator. ([3.1](../profile-events/3-asyncapi-document-standards.md#31-asyncapi-300-required), [3.2](../profile-events/3-asyncapi-document-standards.md#32-one-canonical-asyncapi-entrypoint), [3.4](../profile-events/3-asyncapi-document-standards.md#34-passes-an-asyncapi-validator))
- [ ] `info`, servers, channels, operations and messages are complete. ([3.5](../profile-events/3-asyncapi-document-standards.md#35-complete-asyncapi-info-block), [3.6](../profile-events/3-asyncapi-document-standards.md#36-servers-channels-operations-and-messages), [3.7](../profile-events/3-asyncapi-document-standards.md#37-complete-asyncapi-operation-metadata))
- [ ] Logical channel IDs are stable, their mapping to protocol-native addresses is documented, and no channel address or parameter carries personal data. ([17.2](../profile-events/17-asyncapi-channel-rules.md#172-stable-logical-channel-ids-and-native-addresses), [17.3](../profile-events/17-asyncapi-channel-rules.md#173-no-personal-data-in-channels))
- [ ] Messages carry structured CloudEvents JSON, and security schemes cover every operation. ([17.6](../profile-events/17-asyncapi-channel-rules.md#176-structured-cloudevents-json-payloads), [17.10](../profile-events/17-asyncapi-channel-rules.md#1710-security-schemes-cover-every-operation))
- [ ] Consumer-visible duplicate delivery and ordering behaviour is documented. ([17.11](../profile-events/17-asyncapi-channel-rules.md#1711-duplicate-delivery-contract), [17.12](../profile-events/17-asyncapi-channel-rules.md#1712-ordering-only-when-promised))
- [ ] If you sign event deliveries, the signing profile and its signature metadata are documented. ([16.5](../profile-events/16-signed-event-delivery.md#165-optional-signed-event-delivery), [16.6](../profile-events/16-signed-event-delivery.md#166-signature-metadata-when-used))

## Good practice

Some chapters end with a "Good practice" section, for example on [placeholder text](../part-a/4-documentation-requirements.md#leave-no-placeholder-text), [bulk changes](../part-b/6-http-methods.md#require-an-explicit-selection-for-bulk-changes) and [optimistic concurrency](../part-b/7-http-status-codes.md#if-match-and-412-for-optimistic-concurrency). Read it when it is relevant to your API. It carries no conformance weight ([§1.1](../1-introduction.md#what-this-guide-contains)).

This checklist and artifact validation support specification review. They do not establish deployed implementation conformance or Building Block certification. See [Validating your spec](validating-your-spec.md) for the mechanical checks.
