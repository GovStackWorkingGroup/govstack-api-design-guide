---
description: "Purpose, scope, layering, and verification model of the GovStack Cross-BB API Design Guide."
---

# 1. Introduction

## 1.1 Purpose <a href="#11-purpose" id="11-purpose"></a>

This guide helps GovStack Building Block (BB) editors write consistent API specifications that tools can validate and developers can implement from the published contract. Use [Rules at a glance](all-rules.md) to find rules for [your kind of API](#111-which-rules-apply-to-your-api). For a published API, see [§1.10](#110-applicability-and-transition) for what to update now and what to defer.

### What this guide contains <a href="#what-this-guide-contains" id="what-this-guide-contains"></a>

The guide contains core rules, repository conventions, a draft profile and advice.

**Conformance** requires following the numbered core rules where their conditions hold and the applicable [repository conventions](part-e/20-conformance-and-validation.md#repository-conventions). If a BB publishes an AsyncAPI document or signs event deliveries, also follow the [draft profile](profile-events/README.md) for that surface.

Unnumbered **Good practice** items are optional. The linter reports at most a warning for these items. Chapter and rule numbers have gaps. See [§1.8](#18-layering-what-this-guide-constrains) for what the guide constrains and [§1.9](#19-rule-enforcement-classes) for how to verify a rule.

## 1.2 Scope <a href="#12-scope" id="12-scope"></a>

The guide covers interfaces a BB exposes. Use the following formats to document them.

| Interface | What to publish |
| --- | --- |
| REST over HTTP | [OpenAPI 3.1](part-a/2-openapi-document-standards.md), by default at `api/openapi.yaml`. |
| HTTP push to subscribers | OpenAPI 3.1 [`webhooks`](part-d/16-cloudevents-and-webhooks.md). |
| Brokered channels or event streams (MQTT, AMQP, Kafka, WebSockets, SSE) | [AsyncAPI 3](profile-events/3-asyncapi-document-standards.md) is required, by default at `api/asyncapi.yaml`. Declare [bindings](profile-events/17-asyncapi-channel-rules.md) where they affect the contract. |
| Recognised protocol such as OIDC, OID4VCI, SDMX or OGC | A reference to the standard and optional discovery metadata. A `type: standard` entry in `api/index.yaml` is provisional and cannot pass conformance review. |

Domain events use the [CloudEvents v1.0.2 envelope](part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required) across transports. The AsyncAPI clauses of core rules §4.7, §13.1, §13.3, §18.4 and §19.4 apply only to BBs that publish AsyncAPI documents.

The schema files supply [optional OpenAPI components](part-a/2-openapi-document-standards.md#vendor-the-shared-common-schemas) (`Problem`, `ValidationProblem`, `FieldError`, `PageInfo` in `govstack-openapi-common.yaml`) and the event envelope and transport-neutral errors in `govstack-asyncapi-common.yaml`. [Chapter 20](part-e/20-conformance-and-validation.md#repository-conventions) explains how to link requirements to operations in functionality files or in `api/coverage.yaml`, and when to use `api/index.yaml`.

A BB MAY also expose an API governed by an industry standard. That standard takes precedence only where it governs the surface and conflicts with a guide rule. Other rules still apply, including [personal data in addresses](part-b/8-headers.md#86-no-personal-data-in-addressable-locations), [security declarations](part-d/13-authentication-and-authorisation.md), [errors](part-c/11-errors.md) where the standard defines no envelope, and [versioning and deprecation](part-d/18-compatibility-and-lifecycle.md). For individual fields or envelopes, see [§1.7](#17-precedence-of-external-standards).

The guide does not yet define a role-aware inventory or conformance profile for a separate API the BB only calls. The relevant BB and interoperability specifications have yet to define those client responsibilities. BB-defined callbacks and webhooks still follow [§15.8](part-d/15-asynchronous-operations.md#158-per-request-callback-url) and [§16](part-d/16-cloudevents-and-webhooks.md).

The guide excludes deployment operations such as token validation, certificate trust, key rotation, replay enforcement, audit logging, log redaction, algorithm allowlists, FAPI conformance and infrastructure. It also excludes performance, service level objectives, capacity planning, detailed broker operations, gRPC, GraphQL, file protocols, bulk media streaming, BB-specific implementation guidance and conformance test packs. GovStack governance and the Specification Framework cover ratification, enforcement, the exception lifecycle, transition schedules, conformance levels and artifact ownership.

## 1.3 Relationship to existing GovStack documents <a href="#13-relationship-to-existing-govstack-documents" id="13-relationship-to-existing-govstack-documents"></a>

`govstack-cfr-api` version `0.4.0-draft` is a candidate extension of the GovStack cross-functional requirements (`govstack-cfr`, or CFR). It is not yet a conformant extension. The protocol-native and non-HTTP rules depend on proposed changes in [issue #7](https://github.com/GovStackWorkingGroup/cfr-architecture/issues/7) and [issue #8](https://github.com/GovStackWorkingGroup/cfr-architecture/issues/8).

Under the GovStack Specification Framework, an extending specification may tighten or elaborate a CFR requirement but **MUST NOT** contradict or weaken it. IMMUTABLE requirements cannot change. Before the guide can formally extend the CFR, the conflicts must be resolved and each normative rule must have a CFR identifier and classifiers.

The [CFR cross-references](appendix/proposed-for-cfr.md#guide-and-cfr-cross-references) show how the rules relate to existing requirements. Individual rules also cite CFR identifiers, as [§10.2](part-c/10-data-types-and-formats.md#102-rfc-3339-timestamps) does for `govstack-cfr-data#req-2`. This guide does not replace `govstack-cfr-architecture#req-7`. Its recommendation to follow parts 2 to 7 of the TM Forum REST API Design Guidelines applies independently for as long as the CFR includes it.

[GovStack common terminology](https://specs.govstack.global/architecture/2-common-terminology) is binding. The guide defines only additional terms.

## 1.4 Audience <a href="#14-audience" id="14-audience"></a>

BB specification editors are the primary audience. Implementers and country teams can also use the rules to interpret a BB specification or assess it for adoption.

## 1.5 Language <a href="#15-language" id="15-language"></a>

Only capitalised keywords carry RFC 2119 meaning, as defined by RFC 8174.

- **MUST** and **MUST NOT** are mandatory.
- **SHOULD** and **SHOULD NOT** apply by default. A departure requires written justification.
- **MAY** indicates an option.

Each rule has one level. Its first paragraph uses only that keyword family. Later paragraphs can use the same family or a weaker one. They can also give examples and exceptions.

The generated `rules.yaml` records rule identities, levels, API kinds and compatibility metadata. The [Spectral](https://github.com/stoplightio/spectral) ruleset implements the automated subset. Read the rule for rationale, examples and exceptions. A conflict between prose and either artifact requires an erratum. Neither takes local precedence.

The overview, the pages under **Start here** (including [Rules at a glance](all-rules.md)) and the pages under **Background and references** are non-normative. In a conflict, the numbered rule or repository convention governs.

## 1.6 Exception process <a href="#16-exception-process" id="16-exception-process"></a>

A BB editor **MAY** propose an exception to a **MUST** rule through GovStack governance. An exception **MUST NOT** weaken an inherited IMMUTABLE requirement, broaden an inherited EXTENSIBLE requirement or replace a parent requirement that the GovStack Requirements Model does not permit replacing. The canonical specification **MUST** declare each approved exception using the exact [chapter 20 fields](part-e/20-conformance-and-validation.md#declared-guide-conformance-version).

Until GovStack designates an approval authority and record system, specification reviewers decide and `record` links to their decision. A well-formed, unexpired declaration suppresses only the named rule's findings at or below the declared scope. It cannot suppress file or base-validator findings or establish approval.

## 1.7 Precedence of external standards <a href="#17-precedence-of-external-standards" id="17-precedence-of-external-standards"></a>

Where this guide adopts an external standard or convention on the OpenAPI 3.1, CloudEvents, or AsyncAPI 3 surface, that standard or convention takes precedence over the guide's generic rules for the fields or payloads it covers. The following cases apply.

- RFC 9457 fields inside error envelopes ([§11.1](part-c/11-errors.md#111-rfc-9457-problem-details), carve-out on [§9.2](part-c/9-json-conventions-and-naming.md#carve-out-from-92)).
- CloudEvents fields inside event envelopes ([§16.2](part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required), carve-out on [§9.2](part-c/9-json-conventions-and-naming.md#carve-out-from-92)). Where AsyncAPI and CloudEvents overlap on event payload fields, CloudEvents takes precedence.
- IANA-registered values, notably JOSE and COSE algorithm and curve names and media types, wherever a BB enumerates them (carve-out on [§9.2](part-c/9-json-conventions-and-naming.md#carve-out-from-92)).
- RFC 8615 well-known URIs, whose location is fixed at `/.well-known/` and therefore outside the versioned path scheme ([§5.10](part-b/5-url-structure-and-versioning.md#510-standard-unversioned-endpoints)).
- OAuth 2.0 / OIDC field shapes inside tokens, claims, and discovery documents ([§13.2](part-d/13-authentication-and-authorisation.md#132-oauth-and-oidc-for-citizen-operations)).
- Code-list standards (ISO 3166-1, ISO 4217, BCP 47, E.164) inside their respective fields ([§10.5](part-c/10-data-types-and-formats.md#105-e164-phone-numbers)).

Each precedence **MUST** be named explicitly at the rule it overrides. BBs are encouraged to adopt well-established external standards rather than reinvent shapes for problems those standards already solve. A BB adopting a standard not yet listed **SHOULD** declare the precedence in its spec at the rule it covers, and **SHOULD** raise the adoption with the API Working Group so that it can be added to the next guide revision. Where the adoption conflicts with an existing MUST rule, the exception process ([§1.6](#16-exception-process)) is the formal path.

## 1.8 Layering: what this guide constrains <a href="#18-layering-what-this-guide-constrains" id="18-layering-what-this-guide-constrains"></a>

A core rule constrains what the specification declares. To decide whether a rule belongs in the core, ask whether editors of two BB specifications need to agree on it so that a client can use both APIs without custom handling for each.

Each BB specification identifies its resources, fields, status codes, scopes and errors. An implementation profile records the deployment values the specification leaves open. The guide does not set concrete server URLs, identity-provider endpoints, replay windows, retry counts or retention periods.

Some rules prescribe a format, such as [camelCase](part-c/9-json-conventions-and-naming.md#92-camelcase-field-names) or [`application/problem+json`](part-c/11-errors.md#111-rfc-9457-problem-details). Others require the specification to document a choice, such as the [default sort order (§12.7)](part-c/12-pagination-filtering-sorting.md#127-sort-parameter-convention).

A core rule can bind a client or server when the behaviour forms part of a declared contract. For example, [§6.4](part-b/6-http-methods.md#64-patch-uses-a-registered-patch-format) requires the operation to declare `415` and the server to reject a PATCH request that uses an undocumented media type with that status. Other examples include [trace propagation](part-b/8-headers.md#84-w3c-trace-context-correlation), [retry behaviour](part-d/14-idempotency.md#141-idempotency-key-on-non-idempotent-posts) and [response language](part-e/19-localisation.md#194-declare-the-response-language).

Check that behaviour against a running implementation. Some chapters use a **Layer** note to distinguish declarations from runtime behaviour. Product behaviour independent of a declaration belongs to the CFR. The [CFR appendix](appendix/proposed-for-cfr.md) distinguishes existing product requirements from proposals. Linter advice on `Cache-Control` or `charset` declarations cannot establish runtime behaviour.

## 1.9 Verification details <a href="#19-rule-enforcement-classes" id="19-rule-enforcement-classes"></a>

Each rule's **Verification** details describe available checks and their limits. The summary names the main check. Read the details for any further review or implementation tests. These labels do not report a test result or change the rule's level. A **MUST** remains mandatory even when no automated check exists.

**Semantic review** means judging what an operation, message or field means to the client. For example, a reviewer may need to decide whether an operation creates a resource before checking its response.

| Verification summary | What to check |
| --- | --- |
| Automated specification check | Run the linter on the declared API. |
| Automated specification check and semantic review | Run the linter and check the meaning of the declarations. |
| Automated repository or validator checks | Run the repository checks or base validators named in the rule. |
| Automated repository or validator checks and semantic review | Also check that the declarations describe the intended API. |
| Partial linter check | Run the linter and verify the remaining clauses separately. |
| Partial linter check and semantic review | Check the remaining clauses, including their meaning, after linting. |
| Heuristic check (strict profile) | The optional strict profile flags likely issues. Confirm whether the rule applies and whether the API meets it. |
| Heuristic check (strict profile) and semantic review | Review the API's meaning even if the strict profile flags nothing. |
| Review required | Inspect the specification for the points listed in the rule. |
| Semantic review required | Interpret the API to decide which obligations apply and check them. |
| Additional evidence required | Obtain the other materials named in the rule, such as a shared schema. |
| Semantic review with additional evidence | Use those materials to assess the API, for example by comparing behaviour across releases. |
| Implementation test required | Test the behaviour against a running implementation. |
| Informative only | No conformance check applies. |

For example, [§12.2](part-c/12-pagination-filtering-sorting.md#122-cursor-pagination-by-default) needs three kinds of evidence.

- **File check.** Check the pagination parameters and response schema.
- **Specification review.** Check the documented cursor expiry and deterministic order.
- **Implementation test.** Send an expired cursor and check for `400` with a stable Problem `type`.

Passing the linter alone cannot establish guide or CFR conformance. [Chapter 20](part-e/20-conformance-and-validation.md#repository-conventions) describes checks for repository conventions. Good practice items carry no conformance weight.

## 1.10 Applicability and transition <a href="#110-applicability-and-transition" id="110-applicability-and-transition"></a>

The guide applies in full to new API surfaces and new major versions. A surface counts as published once its contract appears on the BB's default branch or in a released specification. An unmerged proposal alone does not qualify. A new guide release does not require a published API to break compatibility with its existing clients.

Existing surfaces **MUST** adopt requirements that leave the public wire contract unchanged as soon as practical. These include canonical file designation, an inventory where needed, requirement links for the chosen layout, validation, complete metadata and descriptions, accurate examples and security declarations matching deployed behaviour.

A consumer-visible change to paths, field names, representations, identifiers, status semantics, security behaviour, event addresses or any other part of the contract **MUST NOT** be made in place solely to satisfy this guide. It **MUST** ship in the [next major API version](part-d/18-compatibility-and-lifecycle.md#184-breaking-changes-bump-major-version). Until then, document the gap, declare [`profile: legacy`](part-e/20-conformance-and-validation.md#declared-guide-conformance-version) where eligible and follow the [exception process](#16-exception-process).

Every canonical specification [pins exact guide and ruleset versions](part-e/20-conformance-and-validation.md#declared-guide-conformance-version). These pins identify the applicable requirements even during drafting. Validation tooling **MUST NOT** silently substitute a newer version. GovStack governance sets transition and enforcement dates. GovStack aims to release the guide at most once a year so each version stays current for at least a year. A BB updates its pin only when it publishes its next specification version.

The guide follows semantic versioning.

- A patch **MUST NOT** change which specifications conform. It may only correct prose or tooling defects without changing normative meaning.
- During `0.x`, a minor release **MAY** also add or strengthen a requirement.
- From `1.0.0`, a minor release **MAY** add optional guidance, deprecate a rule or relax a requirement, but **MUST NOT** add or strengthen a **MUST** or **SHOULD** requirement. Adding or strengthening a **MUST** or **SHOULD**, removing permitted behaviour or otherwise invalidating a previously conforming specification **MUST** increment the guide's major version.

## 1.11 Which rules apply to your API <a href="#111-which-rules-apply-to-your-api" id="111-which-rules-apply-to-your-api"></a>

Use every matching kind in [Rules at a glance](all-rules.md), then check each rule's conditions.

- **read** covers read-only HTTP APIs, including those that use `POST` only for [search or lookup (§6.6)](part-b/6-http-methods.md#66-post-search-for-complex-queries).
- **write** covers HTTP APIs with mutations. It includes the read rules.
- **events** covers CloudEvents, webhooks and subscription management.
- **deployment** marks a draft profile obligation on a running implementation. No core rule carries this label. A core rule can still require implementation tests for behaviour tied to a declaration, as [§1.8](#18-layering-what-this-guide-constrains) explains.

For example, [§15.8](part-d/15-asynchronous-operations.md#158-per-request-callback-url) applies only when an operation accepts a per-request callback URL.
