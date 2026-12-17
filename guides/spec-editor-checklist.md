---
description: "Review a Building Block API from the client's perspective after validating the files."
---

# Spec editor checklist

After [validating the files](validating-your-spec.md), follow one client interaction from request to outcome. Use the questions that fit your API. The linked rules define the obligations and explain how to verify them. If you depart from a SHOULD, [document why](../1-introduction.md#15-language). Check [Rules at a glance](../all-rules.md) for applicability and level.

## Core rules

### The OpenAPI document

- Can a client resolve the examples and references, identify the contract version and construct a URL from the documented server and path? ([2.1](../part-a/2-openapi-document-standards.md#21-openapi-31-required), [2.5](../part-a/2-openapi-document-standards.md#25-complete-info-block), [2.6](../part-a/2-openapi-document-standards.md#26-meaningful-servers-block))
- Do operation IDs, descriptions, examples and any use-case or personal data markers match what the operation does? ([2.7](../part-a/2-openapi-document-standards.md#27-complete-operation-metadata), [4.1](../part-a/4-documentation-requirements.md#41-useful-schema-descriptions), [4.7](../part-a/4-documentation-requirements.md#47-operation-metadata-extensions))

### Paths and methods

- Can a client identify the major version and distinguish a collection, a single resource and an action? Could an action name also be a valid identifier? ([5.1](../part-b/5-url-structure-and-versioning.md#51-major-version-in-the-path), [5.2](../part-b/5-url-structure-and-versioning.md#52-plural-noun-resources), [5.3](../part-b/5-url-structure-and-versioning.md#53-kebab-case-path-segments), [5.5](../part-b/5-url-structure-and-versioning.md#55-identifiers-as-path-parameters), [5.8](../part-b/5-url-structure-and-versioning.md#58-actions-as-sub-resources), [5.11](../part-b/5-url-structure-and-versioning.md#511-no-trailing-slash))
- If a path uses a standard endpoint exemption, does it serve only the stated purpose? ([5.10](../part-b/5-url-structure-and-versioning.md#510-standard-unversioned-endpoints))
- Does the method fit the effect, including on a retry? For a read using `POST`, is the result a single match or a collection? For `PATCH`, what happens to omitted and null fields? ([6.1](../part-b/6-http-methods.md#61-get-is-safe-and-idempotent), [6.4](../part-b/6-http-methods.md#64-patch-uses-a-registered-patch-format), [6.6](../part-b/6-http-methods.md#66-post-search-for-complex-queries))

### Status codes and headers

- Can a client distinguish completed creation from work accepted for later, malformed input from a domain error, and an empty list from a missing resource? ([7.2](../part-b/7-http-status-codes.md#72-201-created-with-location), [7.5](../part-b/7-http-status-codes.md#75-400-for-malformed-requests), [7.14](../part-b/7-http-status-codes.md#714-all-status-codes-declared))
- Which calls cross services, including any without authentication? Check tracing on those calls and the purpose of each custom header. Could personal data appear in URLs or headers? ([8.4](../part-b/8-headers.md#84-w3c-trace-context-correlation), [8.5](../part-b/8-headers.md#85-no-new-x--prefixed-headers), [8.6](../part-b/8-headers.md#86-no-personal-data-in-addressable-locations))

### Data

- Which names and media types come from an external standard? Are BB codes consistent across namespaces? Could the implementation change without renaming fields? ([9.1](../part-c/9-json-conventions-and-naming.md#91-json-as-default-media-type), [9.2](../part-c/9-json-conventions-and-naming.md#92-camelcase-field-names), [9.11](../part-c/9-json-conventions-and-naming.md#911-single-registered-bb-code), [9.12](../part-c/9-json-conventions-and-naming.md#912-no-implementation-details-in-the-contract))
- Can clients handle unknown fields and new values in extensible sets? ([9.8](../part-c/9-json-conventions-and-naming.md#98-forward-compatible-schemas))
- Can a client use an identifier without interpreting it, distinguish an instant from a local time, and preserve monetary precision? Do examples use the declared codes and formats? ([10.1](../part-c/10-data-types-and-formats.md#101-opaque-server-generated-identifiers), [10.2](../part-c/10-data-types-and-formats.md#102-rfc-3339-timestamps), [10.4](../part-c/10-data-types-and-formats.md#104-decimal-string-monetary-amounts), [10.5](../part-c/10-data-types-and-formats.md#105-e164-phone-numbers))
- For uploads, how does a client choose the encoding and check the size limit? ([10.7](../part-c/10-data-types-and-formats.md#107-binary-uploads-and-base64-payloads))

### Errors

- Can clients distinguish a failed HTTP request from a successful lookup of a failed job? Can they identify each problem by type? ([11.1](../part-c/11-errors.md#111-rfc-9457-problem-details), [11.2](../part-c/11-errors.md#112-stable-http-problem-type-uri))
- For errors in specific JSON body fields, do the pointers in `errors` identify the right fields? For invalid query, path or header parameters, check which reporting option the contract uses. ([11.4](../part-c/11-errors.md#114-field-level-errors-array))

### Collections

- If the response has no pagination, what bounds the result? Can a client tell a complete embedded list from a subset? ([12.1](../part-c/12-pagination-filtering-sorting.md#121-collections-must-paginate))
- For cursor pagination, what are the default and maximum values of `pageSize`? Which unique tie-breaker keeps the default order stable even without client sorting? Can clients detect the last page and recognise an expired cursor? ([12.2](../part-c/12-pagination-filtering-sorting.md#122-cursor-pagination-by-default))
- For offset pagination, what keeps offsets stable? How does a client detect the last page if the response omits `total`? ([12.6](../part-c/12-pagination-filtering-sorting.md#126-offset-pagination-envelope))
- If callers can choose a sort order, which fields and directions are available, and what breaks ties? ([12.7](../part-c/12-pagination-filtering-sorting.md#127-sort-parameter-convention))
- Which filters need a request body? Where do pagination controls go for that search? If clients select fields, which properties can they request? ([12.8](../part-c/12-pagination-filtering-sorting.md#128-simple-equality-filtering), [12.10](../part-c/12-pagination-filtering-sorting.md#1210-sparse-fieldsets-out-of-scope))

### Security

- Who calls each operation? Check the default scheme and any overrides. For protected citizen operations, how does the client obtain access? For service-to-service calls, check the choices for **OpenAPI** or **AsyncAPI** separately. ([13.1](../part-d/13-authentication-and-authorisation.md#131-default-security-on-every-operation), [13.2](../part-d/13-authentication-and-authorisation.md#132-oauth-and-oidc-for-citizen-operations), [13.3](../part-d/13-authentication-and-authorisation.md#133-distinct-scheme-for-bb-to-bb-calls))
- Can a caller identify the required scopes or claims and where to send credentials? Which operations handle personal data and therefore exclude API keys? ([13.4](../part-d/13-authentication-and-authorisation.md#134-namespaced-oauth-scopes), [13.5](../part-d/13-authentication-and-authorisation.md#135-authorization-is-the-credential-channel), [13.6](../part-d/13-authentication-and-authorisation.md#136-api-keys-only-for-operational-endpoints))

### Retries and long-running work

- If a client loses a response, could retrying a `POST` repeat the effect? How does the contract handle duplicates? ([14.1](../part-d/14-idempotency.md#141-idempotency-key-on-non-idempotent-posts))
- For `202`, can a client poll with `GET` at the returned `Location`? Check the Operation representation where content is allowed. A `HEAD` response carries no body. ([15.1](../part-d/15-asynchronous-operations.md#151-202-with-operation-location))
- If a caller supplies a callback URL, how does the recipient authenticate the callback and identify the outcome? ([15.8](../part-d/15-asynchronous-operations.md#158-per-request-callback-url))

### Events delivered over HTTP

- Can subscribers distinguish events from retries using the source and ID? If the BB manages subscriptions, how can callers create, list and delete them? ([16.2](../part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required), [16.11](../part-d/16-cloudevents-and-webhooks.md#1611-subscription-management-interfaces))

### Versions and lifecycle

- Does the version identify the API contract? Can an existing client still send the same requests and handle every response? Check defaults and sort order. Adding a value to a closed response enum requires a new major version. ([18.1](../part-d/18-compatibility-and-lifecycle.md#181-semver-versioning), [18.4](../part-d/18-compatibility-and-lifecycle.md#184-breaking-changes-bump-major-version))
- For deprecated endpoints, can clients find the migration instructions and any planned removal date? ([18.5](../part-d/18-compatibility-and-lifecycle.md#185-deprecation-and-sunset-headers))
- Which language does a client receive by default? If responses vary by language, how does a cache distinguish them? ([19.4](../part-e/19-localisation.md#194-declare-the-response-language))

## Repository conventions

- Which layout does the repository use? For the [framework layout](../part-e/20-conformance-and-validation.md#repository-conventions), follow `api_operation_id` from each published Service API requirement to `resources/api.yml` and back. Is any operation supported only by a draft? Check standard-defined operations against the cited version and subset.

- In the guide layout, does the [inventory](../part-e/20-conformance-and-validation.md#api-surface-inventory) cover every exposed interface? With `noApi: true`, confirm there is no service interface and no `api/coverage.yaml`.
- Can readers find the [canonical entrypoint](../part-e/20-conformance-and-validation.md#one-canonical-openapi-entrypoint) and distinguish [examples and archives](../part-e/20-conformance-and-validation.md#no-divergent-openapi-copies) from the current contract?
- For each API, does the [coverage mapping](../part-e/20-conformance-and-validation.md#functional-requirement-traceability) point to evidence that fulfils the requirement? A `planned` entry in active `requirements` blocks full conformance. A planned entry in `draftRequirements` does not block validation of current artifacts.
- Does [CI run the ruleset](../part-e/20-conformance-and-validation.md#passes-the-govstack-spectral-ruleset) pinned in each [declaration](../part-e/20-conformance-and-validation.md#declared-guide-conformance-version)? Does each legacy surface qualify, and do the approval records support the exceptions claimed?

## Draft profile: only if you publish broker events or sign deliveries

Use the [draft profile](../profile-events/README.md) for the full set of applicable rules.

- For AsyncAPI, can a reader find and validate the current document and follow a message from operation to channel and server? ([3.1](../profile-events/3-asyncapi-document-standards.md#31-asyncapi-300-required), [3.2](../profile-events/3-asyncapi-document-standards.md#32-one-canonical-asyncapi-entrypoint), [3.4](../profile-events/3-asyncapi-document-standards.md#34-passes-an-asyncapi-validator), [3.5](../profile-events/3-asyncapi-document-standards.md#35-complete-asyncapi-info-block), [3.6](../profile-events/3-asyncapi-document-standards.md#36-servers-channels-operations-and-messages), [3.7](../profile-events/3-asyncapi-document-standards.md#37-complete-asyncapi-operation-metadata))
- Do channel addresses protect personal data? Can consumers authenticate, interpret the event and handle duplicates or changes in delivery order? ([17.2](../profile-events/17-asyncapi-channel-rules.md#172-stable-logical-channel-ids-and-native-addresses), [17.3](../profile-events/17-asyncapi-channel-rules.md#173-no-personal-data-in-channels), [17.6](../profile-events/17-asyncapi-channel-rules.md#176-structured-cloudevents-json-payloads), [17.10](../profile-events/17-asyncapi-channel-rules.md#1710-security-schemes-cover-every-operation), [17.11](../profile-events/17-asyncapi-channel-rules.md#1711-duplicate-delivery-contract), [17.12](../profile-events/17-asyncapi-channel-rules.md#1712-ordering-only-when-promised))
- For signed deliveries, can a recipient identify the signing profile and verification material? ([16.5](../profile-events/16-signed-event-delivery.md#165-optional-signed-event-delivery), [16.6](../profile-events/16-signed-event-delivery.md#166-signature-metadata-when-used))

## Good practice

Consult optional advice on [placeholder text](../part-a/4-documentation-requirements.md#leave-no-placeholder-text), [plain-language operation descriptions](../part-a/4-documentation-requirements.md#explain-each-operation-in-plain-language), [bulk changes](../part-b/6-http-methods.md#require-an-explicit-selection-for-bulk-changes) and [optimistic concurrency](../part-b/7-http-status-codes.md#if-match-and-412-for-optimistic-concurrency) where useful.

This review cannot establish deployed behaviour or Building Block certification. Use the [verification details](../1-introduction.md#19-rule-enforcement-classes) to identify checks that require a running implementation.
