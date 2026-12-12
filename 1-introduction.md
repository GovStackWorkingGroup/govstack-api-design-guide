---
description: "Purpose, scope, layering, and verification model of the GovStack Cross-BB API Design Guide."
---

# 1. Introduction

## 1.1 Purpose <a href="#11-purpose" id="11-purpose"></a>

This guide defines the interface rules shared by GovStack Building Block (BB) API specifications, so that each specification is internally consistent, machine-validatable, and implementable from the specification alone.

### What this guide contains <a href="#what-this-guide-contains" id="what-this-guide-contains"></a>

Conformance to this guide means following the core rules, where their conditions hold, and the repository conventions. A BB that publishes an AsyncAPI document or signs event deliveries also follows the draft profile's rules for that surface. The guide holds the kinds of content below.

| Kind | Where you find it | What it means for your specification |
| --- | --- | --- |
| **Core rules** | Numbered headings on the chapter pages, for example "11.1 RFC 9457 problem details". [Rules at a glance](all-rules.md) lists them all. | The rules every BB API specification follows where their conditions hold. |
| **Repository conventions** | The [repository conventions](part-e/20-conformance-and-validation.md#repository-conventions) on the chapter 20 page. | Requirements on how a BB repository is laid out and declared, not on API design. |
| **Good practice** | The "Good practice" section at the end of a chapter. | Advice. It has no number and no conformance weight. Where the linter checks a good practice item, it reports at most a warning. |
| **Draft profile** | The [draft profile for broker events and signed delivery](profile-events/README.md). | Applies only to a BB that publishes an AsyncAPI document or signs event deliveries. |
| **Run-time behaviour** | No rules of its own in this guide. | What a running product does belongs to the GovStack cross-functional requirements (CFR). See [§1.8](#18-layering-what-this-guide-constrains). |

The numbering of chapters and rules has gaps.

## 1.2 Scope <a href="#12-scope" id="12-scope"></a>

This guide constrains **what each BB's API specification declares**, and the **interface-level behavioural contract** that follows from it.

The test for inclusion: *would two BB editors writing two different specs need to agree on this for an integrator to consume both without per-BB glue?*

**In scope:**

- REST APIs over HTTP, documented in OpenAPI 3.1.
- Event payloads and metadata, standardised as CloudEvents across HTTP and non-HTTP transports.
- Event-driven APIs over brokered transports and event streams (MQTT, AMQP, Kafka, WebSockets, SSE). AsyncAPI 3 is the required documentation format for them. The rules for this surface are in the [draft profile](profile-events/README.md), not in the core. A few core rules also say what their requirement looks like in an AsyncAPI document (4.7, 13.1, 13.3, 18.4 and 19.4). Those clauses matter only to a BB that publishes one. Protocol-specific depth is limited because current BBs are mostly REST, which is not a judgement that the ecosystem should remain so. BBs declare the relevant bindings where they affect the contract, and detailed broker-operation guidance is outside this guide or belongs in a protocol profile.
- Webhook subscriptions, documented via OpenAPI 3.1 `webhooks` for HTTP push.
- The schema-only companion files `govstack-openapi-common.yaml` (`Problem`, `ValidationProblem`, `FieldError`, and `PageInfo`) and `govstack-asyncapi-common.yaml` (the reusable event envelope and transport-neutral asynchronous error schemas). Reusing the OpenAPI file is optional: see [Vendor the shared common schemas](part-a/2-openapi-document-standards.md#vendor-the-shared-common-schemas).
- The repository-level API inventory (`api/index.yaml`, when the default canonical paths are insufficient) and functional-requirement traceability file (`api/coverage.yaml`). These are [repository conventions](part-e/20-conformance-and-validation.md#repository-conventions), not core rules.

The provider-facing rules apply to interfaces the BB exposes. The guide does not yet define a role-aware inventory or conformance profile for a standalone counterparty API that the BB only calls. Those client responsibilities await the relevant BB and interoperability specifications. This scope limit does not exempt BB-defined callbacks and webhooks from [§15.8](part-d/15-asynchronous-operations.md#158-per-request-callback-url) and [§16](part-d/16-cloudevents-and-webhooks.md).

The decision tree below summarises which artifact documents which kind of surface (informative). The OpenAPI document rules are in [§2](part-a/2-openapi-document-standards.md), and the rules for events delivered over HTTP are in [§16](part-d/16-cloudevents-and-webhooks.md). The AsyncAPI document rules ([§3](profile-events/3-asyncapi-document-standards.md)) and channel rules ([§17](profile-events/17-asyncapi-channel-rules.md)) are in the draft profile.

```mermaid
flowchart TD
    Q{"What kind of API surface?"} -->|"Synchronous HTTP request-response"| R["REST: OpenAPI 3.1<br/>default api/openapi.yaml or api/index.yaml entry"]
    Q -->|"HTTP push to subscriber URLs"| W["Webhooks: OpenAPI 3.1 webhooks section"]
    Q -->|"Brokered channels or event streams<br/>(MQTT, AMQP, Kafka, WebSockets, SSE)"| A["AsyncAPI 3<br/>default api/asyncapi.yaml or api/index.yaml entry"]
    Q -->|"Recognised protocol-native surface<br/>(for example OIDC, OID4VCI, SDMX, OGC)"| S["Normative standard and discovery metadata<br/>type: standard in api/index.yaml"]
    W --> CE["Domain events use the CloudEvents v1.0.2 envelope"]
    A --> CE
```

A BB MAY additionally expose surfaces under other industry standards (for example, an OGC API surface for spatial data, an OID4VCI surface for credential issuance, or an SDMX surface for statistical interchange). This is whole-surface adoption: the external standard governs that surface where it conflicts with this guide. [§1.7](#17-precedence-of-external-standards) covers the narrower case where an external standard or convention governs specific fields or envelopes inside a GovStack API surface. The guide's cross-cutting rules that do not conflict with the external standard still apply: [§8.6](part-b/8-headers.md#86-no-personal-data-in-addressable-locations) (no personal data in addressable locations), [§13](part-d/13-authentication-and-authorisation.md) (declaring a security scheme), [§11](part-c/11-errors.md) (a consistent error envelope where the external standard defines none), and [§18](part-d/18-compatibility-and-lifecycle.md) (versioning and deprecation). A surface is exempt from a specific rule only where the adopted standard actually governs that rule.

**Out of scope:**

- **Operational behaviour of a deployed BB** (token validation, certificate trust, key rotation, replay enforcement, audit logging, log redaction, algorithm allowlists, FAPI conformance, infrastructure). Run-time requirements on a product belong to the CFR ([§1.8](#18-layering-what-this-guide-constrains)).
- **Ecosystem governance** (ratification, enforcement, exception lifecycle, transition timelines, conformance levels, artifact ownership). These decisions belong to the GovStack governance process and the existing Specification Framework.
- Performance, SLOs, capacity planning.
- gRPC, GraphQL, file protocols, bulk media streaming.
- Implementation guidance for any specific BB.
- Design and maintenance of implementation conformance test packs.

## 1.3 Relationship to existing GovStack documents <a href="#13-relationship-to-existing-govstack-documents" id="13-relationship-to-existing-govstack-documents"></a>

This guide is a candidate GovStack specification intended to extend the CFR. It is not yet a conformant CFR extension: its protocol-native and non-HTTP interface rules propose changes to current CFR wording, tracked in [cfr-architecture issue #7](https://github.com/GovStackWorkingGroup/cfr-architecture/issues/7) and [issue #8](https://github.com/GovStackWorkingGroup/cfr-architecture/issues/8). Under the GovStack Specification Framework an extending specification may tighten or elaborate a cross-functional requirement but **MUST NOT** contradict or weaken one, and a requirement classified IMMUTABLE cannot be altered at all. Where a rule here inherits a cross-functional requirement it cites the requirement identifier, for example `govstack-cfr-data#req-2` in [§10.2](part-c/10-data-types-and-formats.md#102-rfc-3339-timestamps), so that the inheritance and its immutability are visible at the point of use.

The guide's candidate specification identifier is `govstack-cfr-api`, its current version is `0.4.0-draft`, and its proposed parent is the developing `govstack-cfr` specification. The proposed relationships are:

| Guide content | CFR requirement | Relationship |
|---|---|---|
| §2.1, and the repository conventions [one canonical OpenAPI entrypoint](part-e/20-conformance-and-validation.md#one-canonical-openapi-entrypoint) and [no divergent OpenAPI copies](part-e/20-conformance-and-validation.md#no-divergent-openapi-copies) | `govstack-cfr-quality#req-4` | OpenAPI versions, discovery, and validation for applicable HTTP APIs. |
| §16.2, and the draft profile [§3](profile-events/3-asyncapi-document-standards.md) and [§17](profile-events/17-asyncapi-channel-rules.md) | `govstack-cfr-architecture#req-19` | AsyncAPI and CloudEvents documentation for asynchronous interfaces. |
| §5.1, §18.1, §18.4 | `govstack-cfr-architecture#req-3` | Explicit versioning and compatibility. |
| §6.1, §14.1, and [§6 good practice](part-b/6-http-methods.md#return-204-from-a-synchronous-hard-delete) on DELETE responses. The run-time statements on PUT and on idempotent replay are [proposed for the CFR](appendix/proposed-for-cfr.md). | `govstack-cfr-architecture#req-5` | HTTP and idempotency behaviour. |
| §8.6, and the draft profile [§17.3](profile-events/17-asyncapi-channel-rules.md#173-no-personal-data-in-channels) | `govstack-cfr-architecture#req-6` | Data-protection constraints for addresses and metadata. |
| §8.4, §11.2, and the draft profile [§17.8](profile-events/17-asyncapi-channel-rules.md#178-message-headers-and-idempotency-metadata) | `govstack-cfr-architecture#req-13` | Trace Context and correlation. |
| §5.10 | `govstack-cfr-architecture#req-15` | Informative reference to CFR health requirements. |
| §16.2, and [§15 good practice](part-d/15-asynchronous-operations.md#completion-notification-by-webhook) on completion notification | `govstack-cfr-architecture#req-14` | Callbacks and completion notifications. |
| §18.5, and the draft profile [§18.7](profile-events/18-asyncapi-deprecation.md#187-asyncapi-deprecation-metadata) | `govstack-cfr-architecture#req-17` | Consumer-visible deprecation. |
| §9.8, §18.4 | `govstack-cfr-architecture#req-18` | Tolerant-reader and additive-change behaviour. |
| §19.4. The run-time statements on honouring the request language and on stable content are [proposed for the CFR](appendix/proposed-for-cfr.md#honour-the-request-language). | `govstack-cfr-quality#req-8` | Localisation. |
| §13.1 to §13.6, and the draft profile [§17.10](profile-events/17-asyncapi-channel-rules.md#1710-security-schemes-cover-every-operation) | `govstack-cfr-security#req-3` | OIDC, OAuth, and service authentication declarations. |
| §11.2, §11.4 | `govstack-cfr-security#req-16` | Structured validation errors without exposed internals. |
| None. The UTF-8 statement is [proposed for the CFR](appendix/proposed-for-cfr.md#utf-8-text-encoding), which already holds it. | `govstack-cfr-data#req-1` | Immutable UTF-8 requirement. |
| §10.2 | `govstack-cfr-data#req-2` | Immutable UTC timestamp requirement. |
| §9.1, §10.2, §10.4, §10.5, §10.7 | `govstack-cfr-data#req-3` | Interoperable data representations and code lists. |
| None. The protected-transport statement is [proposed for the CFR](appendix/proposed-for-cfr.md#protected-transport), which already holds it. | `govstack-cfr-security#req-1` | Immutable protected-transport outcome. |

These mappings are alignment references, not formal inheritance declarations. They become formal only after the conflicting parent wording is resolved and each normative guide rule has a CFR identifier and classifiers. This guide does not replace `govstack-cfr-architecture#req-7`, which continues to apply independently while it remains in the CFR. Passing this guide's linter therefore does not by itself prove complete CFR conformance.

The binding [GovStack common terminology](https://specs.govstack.global/architecture/2-common-terminology) applies to this guide. Terms defined there keep that meaning here, and the guide defines only the terms it adds.

## 1.4 Audience <a href="#14-audience" id="14-audience"></a>

1. **Primary.** GovStack BB specification editors (the people writing the OpenAPI files).
2. **Secondary.** Implementers reading a BB specification to build a compliant system.
3. **Tertiary.** Country teams adopting BBs into a national architecture.

The guide is written for lookup, not end-to-end reading. Sections are self-contained where possible.

## 1.5 Language <a href="#15-language" id="15-language"></a>

The guide uses RFC 2119 language, normative only in capitals as RFC 8174 describes: **MUST**, **MUST NOT**, **SHOULD**, **SHOULD NOT**, **MAY**. A MUST rule is mandatory for conformance. A SHOULD rule is expected by default and requires written justification to skip. A MAY rule is optional.

Each rule has exactly one level. The first paragraph of a rule body uses keywords from one family only (MUST and MUST NOT, SHOULD and SHOULD NOT, or MAY), and that family is the rule's level. Later paragraphs add weaker statements, examples, and carve-outs, never a stronger statement.

`rules.yaml` and the companion Spectral ruleset are the reference expressions of the rules: `rules.yaml` for each rule's identity, level, API kinds, and compatibility metadata, and the ruleset for the machine-checkable subset. The prose on each page supplies the rationale, examples, and carve-outs that give a rule its meaning. If the prose and an artifact disagree, that is a defect in the guide, resolved by an erratum rather than by preferring one locally.

The Overview, the pages under "Start here", and the appendices are non-normative. Where one of them and a numbered rule or repository convention appear to conflict, the rule or convention governs.

## 1.6 Exception process <a href="#16-exception-process" id="16-exception-process"></a>

A BB editor **MAY** propose deviating from a **MUST** rule through the GovStack governance process. An exception **MUST NOT** weaken an inherited IMMUTABLE requirement, broaden an inherited EXTENSIBLE requirement, or replace a parent requirement that the GovStack Requirements Model does not permit replacing. The canonical specification **MUST** declare each approved exception using the exact fields of the [declared guide conformance version](part-e/20-conformance-and-validation.md#declared-guide-conformance-version) repository convention.

A declared exception takes effect when it is well-formed and unexpired: the linter then suppresses the ruleset findings of the rule it names, at or below its declared scope. Findings from the linter's file and base-validator checks cannot be suppressed. GovStack has not yet designated an approval authority or a record system for exceptions. Until it does, the reviewers of the specification decide whether to accept an exception, and `record` points to where that decision is written down.

## 1.7 Precedence of external standards <a href="#17-precedence-of-external-standards" id="17-precedence-of-external-standards"></a>

Where this guide adopts an external standard or convention on the OpenAPI 3.1, CloudEvents, or AsyncAPI 3 surface, that standard or convention takes precedence over the guide's generic rules for the fields or payloads it covers. The known precedences are:

- RFC 9457 fields inside error envelopes ([§11.1](part-c/11-errors.md#111-rfc-9457-problem-details); carve-out on [§9.2](part-c/9-json-conventions-and-naming.md#carve-out-from-92)).
- CloudEvents fields inside event envelopes ([§16.2](part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required); carve-out on [§9.2](part-c/9-json-conventions-and-naming.md#carve-out-from-92)). Where AsyncAPI and CloudEvents overlap on event payload fields, CloudEvents takes precedence.
- IANA-registered values, notably JOSE and COSE algorithm and curve names and media types, wherever a BB enumerates them (carve-out on [§9.2](part-c/9-json-conventions-and-naming.md#carve-out-from-92)).
- RFC 8615 well-known URIs, whose location is fixed at `/.well-known/` and therefore outside the versioned path scheme ([§5.10](part-b/5-url-structure-and-versioning.md#510-standard-unversioned-endpoints)).
- OAuth 2.0 / OIDC field shapes inside tokens, claims, and discovery documents ([§13.2](part-d/13-authentication-and-authorisation.md#132-oauth-and-oidc-for-citizen-operations)).
- Code-list standards (ISO 3166-1, ISO 4217, BCP 47, E.164) inside their respective fields ([§10.5](part-c/10-data-types-and-formats.md#105-e164-phone-numbers)).

Each precedence **MUST** be named explicitly at the rule it overrides. BBs are encouraged to adopt well-established external standards rather than reinvent shapes for problems those standards already solve. A BB adopting a standard not yet listed **SHOULD** declare the precedence in its spec at the rule it covers, and **SHOULD** raise the adoption with the API Working Group so that it can be added to the next guide revision. Where the adoption conflicts with an existing MUST rule, the exception process ([§1.6](#16-exception-process)) is the formal path.

## 1.8 Layering: what this guide constrains <a href="#18-layering-what-this-guide-constrains" id="18-layering-what-this-guide-constrains"></a>

This guide sits at the top of a stack, and keeping the layers distinct is what stops a design rule from drifting into an implementation decision:

- **This guide** fixes the *shape* of every BB API (the core rules). It is generic and binds the spec author.
- **A BB specification** (the OpenAPI/AsyncAPI document for one BB) fills that shape with concrete content: which resources, fields, status codes, scopes, and error names that BB has. The guide constrains the shape, and the BB spec owns the content.
- **An implementation profile** records the concrete deployment values a spec deliberately leaves open: server URLs, identity-provider endpoints, replay windows, retry counts, retention periods. The guide never fixes these.
- **A running deployment** has operational behaviour that no specification expresses. It is outside this guide's scope ([§1.2](#12-scope)).

```mermaid
flowchart TB
    G["This guide<br/>fixes the shape of every BB API"] --> S["BB specification<br/>fills the shape with one BB's content"]
    S --> P["Implementation profile<br/>records deployment values the spec leaves open"]
    P --> D["Running deployment<br/>operational behaviour outside this guide"]
```

A rule earns a place in this guide only if it constrains the specification document. Every core rule is one of two kinds:

1. **Spec-shape** rules constrain what the spec declares and are verifiable by reading the file (for example, [§9.2](part-c/9-json-conventions-and-naming.md#92-camelcase-field-names) camelCase, [§11.1](part-c/11-errors.md#111-rfc-9457-problem-details) `application/problem+json`).
2. **Documentation-obligation** rules require the spec to write down a contract whose value the guide does not itself fix (for example, [§14.1](part-d/14-idempotency.md#141-idempotency-key-on-non-idempotent-posts), which makes the spec document the accepted key syntax and its replay-window contract, and [§12.7](part-c/12-pagination-filtering-sorting.md#127-sort-parameter-convention), which makes it document the default sort order).

Run-time behaviour that an integrator relies on, such as idempotent replay or honouring the request language, is not a rule kind of this guide. A specification cannot show most of it and the specification linter cannot check it. Where a declaration is visible, as for `Cache-Control` on errors and a UTF-8 `charset`, the linter gives advice only. Run-time behaviour belongs to the CFR, and [Proposed for the CFR](appendix/proposed-for-cfr.md) lists the statements this guide offers to it. Three core rules ([§8.4](part-b/8-headers.md#84-w3c-trace-context-correlation), [§14.1](part-d/14-idempotency.md#141-idempotency-key-on-non-idempotent-posts) and [§19.4](part-e/19-localisation.md#194-declare-the-response-language)) still name the behaviour that their declaration promises. That part of each rule needs verification against an implementation.

Where a section mixes declarations with run-time behaviour, a **Layer** note at the top of that section says which is which. The layer and the verification method are separate: [§1.9](#19-rule-enforcement-classes) describes how each rule is verified.

## 1.9 Verification details <a href="#19-rule-enforcement-classes" id="19-rule-enforcement-classes"></a>

Each numbered rule ends with its **Verification** details: a summary of the current kind of check, then a paragraph on what the check covers and what remains to be verified. The summaries are:

- **Automated specification check** or **Automated repository or validator checks**: the linter or a base validator examines the declared artifacts. The paragraph identifies the scope of the check.
- **Partial linter check** or **Heuristic check in the optional strict profile**: the check covers only the stated structure or heuristic. The remaining clauses need separate verification.
- **Additional context required for verification** or **Review or evidence assessment required**: the declaration alone cannot establish conformance.
- **Runtime verification required; outside the specification linter**: the check is made against a running implementation and can use automated tests, a manual procedure, or operational evidence.
- **Informative; no conformance check**: the entry imposes no conformance check.

A summary can end with "Semantic review is also required." The rule then has clauses that depend on what the API means, such as whether an operation creates a resource, and a reviewer judges those clauses whatever the automated check covers.

These details describe verification methods and limits, not an executed test or a conformance result. For example, the linter checks temporal schema declarations under [§10.2](part-c/10-data-types-and-formats.md#102-rfc-3339-timestamps), while UTC serialization also needs instance or implementation verification. Trace context propagation under [§8.4](part-b/8-headers.md#84-w3c-trace-context-correlation) can be tested automatically against an implementation even though it is outside the specification linter.

Verification details do not change a rule's RFC 2119 level. A MUST remains mandatory whether checked by a linter, reviewed from evidence, or tested at runtime.

Good practice items have no Verification details, because they carry no conformance weight. Each repository convention on the [chapter 20 page](part-e/20-conformance-and-validation.md#repository-conventions) says what the linter checks for it.

## 1.10 Applicability and transition <a href="#110-applicability-and-transition" id="110-applicability-and-transition"></a>

This guide applies in full to new API surfaces and to new major versions of existing surfaces. An already-published BB specification is not retroactively wire-incompatible merely because a newer guide exists.

Existing surfaces **MUST** adopt requirements that do not change their public wire contract as soon as practical:

- canonical-file designation
- `api/index.yaml` where needed
- `api/coverage.yaml`
- validation
- complete metadata and descriptions
- accurate examples
- security declarations that describe the behaviour already deployed

A change to paths, field names, representations, identifiers, status semantics, security behaviour, event addresses, or another consumer-visible contract **MUST NOT** be made in place solely to satisfy this guide. It **MUST** be released in the next major API version under [§18.4](part-d/18-compatibility-and-lifecycle.md#184-breaking-changes-bump-major-version). Until that major version, the existing surface documents the gap, declares `profile: legacy` under the [declared guide conformance version](part-e/20-conformance-and-validation.md#declared-guide-conformance-version) where it qualifies, and follows the approved exception process rather than silently changing the wire contract.

For this transition, a surface is published when its contract is on the BB's default branch or in a released specification version. An unmerged proposal alone is not publication.

What conformance to this guide means is set out in [§1.1](#what-this-guide-contains).

The GovStack governance process owns the transition schedule, conformance levels, and enforcement dates for existing BBs. Every canonical specification pins the exact guide and ruleset versions it uses under the [declared guide conformance version](part-e/20-conformance-and-validation.md#declared-guide-conformance-version) repository convention. Validation tooling **MUST NOT** silently substitute a newer compatible-looking version. The intended cadence is at most one guide release per year, so that a specification pinned to a guide version stays on a current version for at least a year. A BB moves to a newer guide version when it publishes its next specification version, not mid-cycle.

The guide itself follows SemVer. A guide patch release **MUST NOT** change which specifications conform. It may only correct prose or tooling defects without changing normative meaning. From `1.0.0` onward, a guide minor release **MAY** add optional guidance, deprecate a rule, or relax a requirement, but **MUST NOT** add or strengthen a **MUST** or **SHOULD** requirement. Adding or strengthening a **MUST** or **SHOULD**, removing a permitted behaviour, or otherwise making a previously conforming specification non-conforming **MUST** increment the guide major version. During the `0.x` drafting series, a minor release **MAY** also add a requirement or strengthen an existing one. Exact conformance declarations remain meaningful throughout, because a pinned version still names exactly which text applies.

## 1.11 Which rules apply to your API <a href="#111-which-rules-apply-to-your-api" id="111-which-rules-apply-to-your-api"></a>

Not every rule applies to every BB. Each rule is assigned one or more API kinds, shown in the "Applies to" column of [Rules at a glance](all-rules.md). The core rules use three values:

- **read**: a read-only HTTP API, where `POST` appears only for search or lookup under [§6.6](part-b/6-http-methods.md#66-post-search-for-complex-queries). This is the smallest set and the one to start from.
- **write**: an HTTP API with mutations. This is the full set of rules a read-write API follows. It includes the read rules, and a few of its rules apply only to mutations, for example on creation, idempotency, and asynchronous operations.
- **events**: an event or webhook surface: CloudEvents, webhooks, subscription management.

A fourth value, **deployment**, marks a run-time obligation that is checked against an implementation, not against the specification. No core rule carries it, because run-time requirements belong to the CFR. Draft profile rules may carry it.

A BB reads the kinds that match the surfaces it exposes and applies each rule where its stated conditions hold. For example, [§15.8](part-d/15-asynchronous-operations.md#158-per-request-callback-url) applies only when an operation accepts a per-request callback URL.
