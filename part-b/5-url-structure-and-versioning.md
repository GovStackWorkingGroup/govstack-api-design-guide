---
description: "Rules governing URL path structure, resource naming, and version placement in the API surface."
---

# 5. URL structure and versioning

{% hint style="info" %}
**Intent.** Paths identify resources consistently, versions are visible, and custom operations have distinct routes.

**Applies to:** OpenAPI surface only (HTTP/REST).
{% endhint %}

## 5.1 Show the major version <a href="#51-major-version-in-the-path" id="51-major-version-in-the-path"></a>

<!-- rule-class: M -->

A versioned HTTP API **MUST** show its major contract version unambiguously through its declared versioning mechanism. The canonical contract **MUST** show each increase in the major version. A recognised protocol standard may use its own version negotiation. Its native addresses **MUST NOT** be rewritten solely to match this guide's version format.

New GovStack resource APIs **SHOULD** put the major version before the resource hierarchy in each versioned path key, using `/v{N}/...` (for example, `/v1/policies`) without duplicating the version in `servers`. A stable deployment routing prefix can precede the path (see [§2.6](../part-a/2-openapi-document-standards.md#26-meaningful-servers-block)).

Putting the major version in every server URL (for example, `https://{gatewayHost}/v1`) also meets the requirement. The client sends the same URL either way. Using path keys lets one OpenAPI document describe both the versioned resources and the unversioned endpoints in [§5.10](#510-standard-unversioned-endpoints).

The major version belongs to the API contract. Independently exposed APIs can have separate versions (see [one canonical OpenAPI entrypoint](../part-e/20-conformance-and-validation.md#one-canonical-openapi-entrypoint)). The standard endpoints in [§5.10](#510-standard-unversioned-endpoints) omit the API major version, except that a specification document sits under the version prefix of the API it describes.

<!-- verification:start -->
**Verification:** Partial linter check.

The linter warns when a path lacks the `/v{N}/` prefix, except on standard endpoints under §5.10. It compares the major version in `info.version` with OpenAPI prefixes such as `/v2/` and AsyncAPI channel segments such as `.v2.`. It warns about mismatches and missing channel versions. A reviewer checks that any other declared mechanism clearly exposes the same major version.
<!-- verification:end -->

## 5.2 Use plural nouns for collections and singular nouns for singletons <a href="#52-plural-noun-resources" id="52-plural-noun-resources"></a>

<!-- rule-class: M+R -->

Paths **MUST** name resources with nouns. Collections **MUST** use plural nouns. A resource that occurs exactly once in its context (a singleton) **MUST** use a singular noun. A path for a create, read, update or delete (CRUD) operation **MUST NOT** contain a verb.

- Use `/policies` for a collection. `/policy` is singular.
- Use `/v1/profile` for the authenticated caller's profile or `/v1/persons/{personId}/photo` for a person's single photo.
- Use `POST /v1/events` to create an event. Avoid `POST /v1/event/new`, which puts the action in the path.

An action sub-resource keeps its verb under [§5.8](#58-actions-as-sub-resources). A name fixed by an external standard keeps the form that standard specifies.

An API can expose several collections. Each has its own documented resource scope and schemas. Different HTTP methods can act on the same resource URI. API families and tags can group capabilities without matching URL prefixes. Coordinate resource names across the API's shared paths.

<!-- verification:start -->
**Verification:** Heuristic check (strict profile) and semantic review.

The optional strict profile warns when the last word of a literal path segment does not end in `s`. It skips standard endpoints under §5.10, version segments, path parameters, `health`, `ready` and final `search` and `lookup` segments. It skips a final segment such as `profile` when a `GET` returns a single object and there is no `POST` at that path. It can flag other action names and names from external standards. A second check warns about words such as `create`, `update`, `delete` or `list` in the final segment. A reviewer checks plural collection names, stand-alone singular resources and whether an action expresses a domain operation or CRUD.
<!-- verification:end -->

## 5.3 Use kebab-case for literal path segments <a href="#53-kebab-case-path-segments" id="53-kebab-case-path-segments"></a>

<!-- rule-class: M -->

Literal path segments **MUST** use lower-case kebab-case. Use only lower-case letters, digits and hyphens. Place hyphens only between words, as in `/event-subscriptions`. This excludes file extensions.

An API governed by an external standard keeps the spelling that standard specifies. For example, RFC 8615 fixes the `.well-known` prefix.

<!-- verification:start -->
**Verification:** Automated specification check.

The linter flags literal path segments outside lower-case kebab-case, including file names such as `reports.csv` and custom methods such as `events:search`. It skips path parameters, `/v{N}` segments and standard endpoints under §5.10. Elsewhere, a name from an external standard needs a declared exception if it fails this check.
<!-- verification:end -->

## 5.5 Put resource identifiers in the path <a href="#55-identifiers-as-path-parameters" id="55-identifiers-as-path-parameters"></a>

<!-- rule-class: M+R -->

Resource identifiers **MUST** be path parameters. A query parameter cannot take the place of a path parameter.

For example, use `DELETE /v1/events/{eventId}`. The form `DELETE /v1/event?event_id=...` puts the identifier in the query.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter checks query parameters declared directly on `GET` and `DELETE` operations. It flags `id` and names ending in `Id` or `_id`, including valid filters such as `programId`. A reviewer distinguishes filters from resource identifiers and checks that the latter appear in the path.
<!-- verification:end -->

## 5.8 Use action sub-resources for custom operations <a href="#58-actions-as-sub-resources" id="58-actions-as-sub-resources"></a>

<!-- rule-class: R -->

An operation that does not fit a standard CRUD method **MUST** use an action sub-resource. It **MUST NOT** append a colon and verb (`:verb`) to a path segment. A collection action name **MUST NOT** be a valid identifier in that collection.

- `POST /v1/events/{eventId}/cancel` acts on one event.
- `POST /v1/events/search` and `POST /v1/events/lookup` act on the collection.

OpenAPI matches a concrete path before a templated path. A request to `/v1/events/search` therefore always selects the action. A client could never reach an event with the identifier `search` at that path.

Exclude action names such as `search` and `lookup` through the documented identifier format (for example, a UUID or a schema pattern that rejects those names) or explicitly reserve them in the specification.

Each operation keeps the HTTP semantics in [§6](6-http-methods.md). An action can be read-only. A lookup or search with a request body follows [§6.6](6-http-methods.md#66-post-search-for-complex-queries).

<!-- verification:start -->
**Verification:** Review required.

The linter flags a `:verb` suffix on a path segment under §5.3. A reviewer checks that custom operations use action sub-resources. The reviewer also checks that the identifier format excludes action names such as `search` or that the specification reserves them.
<!-- verification:end -->

## 5.10 Reserve standard endpoints for their stated purposes <a href="#510-standard-unversioned-endpoints" id="510-standard-unversioned-endpoints"></a>

<!-- rule-class: M -->

A Building Block **MUST NOT** place a business resource under a standard endpoint to avoid §5.1 to §5.3 or §12. These endpoints are read-only and **MUST NOT** declare `POST`, `PUT`, `PATCH` or `DELETE`.

Only the following endpoints sit outside the business API because other conventions or standards fix their location or spelling.

| Endpoint | Where the exemption applies |
| --- | --- |
| Well-known URI | Under `/.well-known/` (RFC 8615). For example, the RFC 9727 API catalog uses `/.well-known/api-catalog`. |
| Health or readiness check | At `/health` or `/ready`, when the Building Block exposes the check. |
| Specification discovery | For specifications served at runtime, the document sits directly under the API version prefix (for example, `/v1/openapi.json`) so each major version has its own document. Without a prefix, serve it at the root (for example, `/openapi.json`). The conventional names are `openapi.json` and `asyncapi.json`. |

These endpoints are exempt from [§5.1](#51-major-version-in-the-path), [§5.2](#52-plural-noun-resources), [§5.3](#53-kebab-case-path-segments) and the collection rules in [§12](../part-c/12-pagination-filtering-sorting.md). No other endpoint **MAY** claim this exemption. For an unauthenticated endpoint in the table, an explicit empty security requirement (`security: []`) satisfies [§13.1](../part-d/13-authentication-and-authorisation.md#131-default-security-on-every-operation).

The Cross-Functional Requirements cover health checks in [Architecture requirement 15, Observability and monitoring](https://github.com/GovStackWorkingGroup/cfr-architecture/blob/development/spec/6-cross-functional-requirements/6.3-architecture.md#15-observability-and-monitoring-functionality-is-implemented-recommended-extensible-observable) (`govstack-cfr-architecture#req-15`).

A static document linked from a well-known URI, such as a metadata document or linkset, is published content outside the business API. It **MAY** be served from any stable HTTPS location and need not appear in the OpenAPI document.

<!-- verification:start -->
**Verification:** Automated specification check.

The linter recognises `/health`, `/ready` and every path under `/.well-known/`. It also recognises `openapi.json` and `asyncapi.json` at the root or directly under a version prefix such as `/v1/`. It flags `POST`, `PUT`, `PATCH` and `DELETE` on these endpoints. It skips version-prefix, kebab-case, plural-noun and pagination checks there. A reviewer checks that `GET` exposes no business resource on these paths.
<!-- verification:end -->

## 5.11 Omit the trailing slash <a href="#511-no-trailing-slash" id="511-no-trailing-slash"></a>

<!-- rule-class: M -->

A path key **MUST NOT** end with a slash. The root path `/` is the only exception.

Use `/v1/policies`. Under RFC 3986, `/v1/policies/` is a different URI. Declaring both gives one resource two addresses. How a running product responds when a client adds a trailing slash is outside this guide.

<!-- verification:start -->
**Verification:** Automated specification check.

The linter flags a trailing slash on any OpenAPI path key, including standard endpoints under §5.10. Only the root path `/` is exempt.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

This advice is optional. Where the linter checks it, it reports at most a warning.

### Keep path nesting shallow <a href="#keep-path-nesting-shallow" id="keep-path-nesting-shallow"></a>

Nest a child resource under its parent when the child cannot exist without it, for example `/v1/cases/{caseId}/attachments`. Keep the path hierarchy shallow all the same. Aim for at most two levels of nesting after `/v{N}/`. Deep nesting makes paths hard to read and discourages addressable sub-resources. The linter counts literal segments after the version and skips path parameters. When reviewing a warning, check whether a literal is a fixed identifier.
