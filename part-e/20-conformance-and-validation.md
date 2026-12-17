---
description: "Identify the API files, map requirements to operations and messages, and declare guide versions and exceptions."
---

# 20. Conformance and validation

{% hint style="info" %}
**Intent.** Reviewers can find the authoritative API files in a Building Block (BB) repository and trace each requirement to its evidence.

**Applies to:** Universal. For commands, see [Validating your spec](../guides/validating-your-spec.md), including the [AsyncAPI CLI](https://github.com/asyncapi/cli) and [Spectral](https://github.com/stoplightio/spectral) checks for the [draft profile](../profile-events/README.md).
{% endhint %}

## Repository conventions <a href="#repository-conventions" id="repository-conventions"></a>

These six conventions are [required for conformance](../1-introduction.md#what-this-guide-contains) where applicable. Choose the layout already used by your Building Block. The Specification Framework defines the structure of a specification and its requirement metadata. The guide checks the API files and their links to requirements.

**Framework layout.** If your BB defines one Service API in `resources/api.yml`, use [`--layout framework`](../guides/validating-your-spec.md#the-govstack-spectral-ruleset). Record each link in the [functionality file](#functional-requirement-traceability). Keep one contract and omit `api/coverage.yaml`. If you have an `api/index.yaml` inventory, use the guide layout so the linter checks every entry. This opt-in check supports the [proposed interface review](https://github.com/GovStackWorkingGroup/specification-framework/pull/19). It cannot award a maturity level.

**Guide layout (default).** Keep existing repositories on their current layout. The following table covers this layout.

| What the BB exposes | Files to check |
| --- | --- |
| HTTP API or webhook | [Canonical OpenAPI file](#one-canonical-openapi-entrypoint) and any [copies](#no-divergent-openapi-copies) |
| Brokered events or streams | [Canonical AsyncAPI file](../profile-events/3-asyncapi-document-standards.md#32-one-canonical-asyncapi-entrypoint) |
| Custom locations, independently versioned APIs or a standard-defined interface | [Inventory](#api-surface-inventory) in `api/index.yaml` |
| Any API | [Requirement mappings](#functional-requirement-traceability) in `api/coverage.yaml` |
| No service interface | [Inventory](#api-surface-inventory) with `noApi: true` and a reason. Omit `api/coverage.yaml`. |

Check the [declared versions](#declared-guide-conformance-version) in canonical files and example contracts. A reviewer verifies that continuous integration (CI) runs the [declared ruleset](#passes-the-govstack-spectral-ruleset).

### One canonical OpenAPI entrypoint <a href="#one-canonical-openapi-entrypoint" id="one-canonical-openapi-entrypoint"></a>

In the framework layout, use `resources/api.yml` for the Service API across the core and extensions. In the guide layout, the canonical OpenAPI file **MUST** be `api/openapi.yaml` unless the [inventory](#api-surface-inventory) specifies the path. Use the guide layout for multiple independently versioned interfaces and list each in the inventory.

Either approach **MUST** identify exactly one canonical file per interface. The legacy paths `api/swagger.yaml` and `api/swagger.json` cannot serve as canonical files. The canonical file **MAY** use `$ref` to include other repository files if every reference resolves.

**What the linter checks.** The driver checks that the chosen entrypoint exists, declares OpenAPI and uses the expected location. The base validator checks the document and its references.

### No divergent OpenAPI copies <a href="#no-divergent-openapi-copies" id="no-divergent-openapi-copies"></a>

Other locations, including `spec/.gitbook/assets/`, alternative filenames and JSON copies, **MUST NOT** contain divergent copies. Markdown documentation **MUST** load OpenAPI snippets by reference from a canonical file.

Support files and example contracts are neither canonical API surfaces nor divergent copies.

- **Support files.** Component libraries under `api/common/` or `api/examples/` contain no operations.
- **Examples.** OpenAPI documents under `api/examples/` that declare operations illustrate how a deployment uses a canonical interface. These example contracts require [validation](../part-a/2-openapi-document-standards.md#21-openapi-31-required) and cannot satisfy requirement coverage.
- **Archives.** A BB **MAY** keep historical contracts under `api/legacy/` if it labels them as historical and separates them from the current inventory. Discovery skips these archives. Explicitly declared or referenced files still participate in validation wherever they reside.

**What the linter checks.** The linter flags OpenAPI documents outside the declared surfaces. It skips archives in `api/legacy/` and checks examples under `api/examples/` separately. Naming another folder `examples` does not exempt it. A reviewer checks that documentation snippets load from the canonical file and that historical contracts are labelled.

### API surface inventory <a href="#api-surface-inventory" id="api-surface-inventory"></a>

**Framework layout.** The single local contract identifies the Service API. If a domain standard defines the interface instead, cite the standard, version, supported options and subset in the specification and review the operation references against that subset. Use the standard’s own tests where available. A BB with no Service API documents the interfaces it does offer. Neither case needs a placeholder OpenAPI document. The local contract check does not assess either case.

**Guide layout.** If neither default file exists, the BB **MUST** provide `api/index.yaml`. A BB using only the default paths `api/openapi.yaml` or `api/asyncapi.yaml`, or both, **MAY** omit the inventory, subject to the [one canonical entrypoint](#one-canonical-openapi-entrypoint) requirement for independently versioned interfaces.

The inventory **MUST** contain `version: 1` and exactly one of the following.

- A non-empty `apis` list.
- `noApi: true` and a non-empty `reason` when the BB exposes no service interface.

`apis` and `noApi` **MUST NOT** coexist. A BB **MUST NOT** use `noApi` just because it lacks an OpenAPI or AsyncAPI file. A repository with neither a discoverable contract nor an explicit declaration fails conformance.

Each OpenAPI or AsyncAPI entry **MUST** declare `type` (`openapi` or `asyncapi`) and `path` (a unique repository-relative YAML path inside `api/`). Each path **MUST** resolve to a canonical file of the declared type.

**Recognised standards.** An interface governed directly by a protocol standard **MAY** use `type: standard` instead. Supply a non-empty `name` and an absolute HTTPS `reference` to the normative specification or profile. The optional `discovery` value names its standard discovery endpoint. An OpenID Connect provider, for example, can reference the standard directly without describing its protocol endpoints in OpenAPI.

Until GovStack approves a registry or profile for recognised standards and their evidence ([CFR issue 7](https://github.com/GovStackWorkingGroup/cfr-architecture/issues/7)), these entries **MAY** be used in advisory review but **MUST NOT** produce a passing conformance result. A link alone cannot establish implementation of the standard.

**Example (informative).** A BB with two independently versioned surfaces:

```yaml
version: 1
apis:
  - type: openapi
    path: api/citizen/openapi.yaml
  - type: asyncapi
    path: api/events/asyncapi.yaml
```

**Example (informative).** A standards-defined interface:

```yaml
version: 1
apis:
  - type: standard
    name: OpenID Connect
    reference: https://openid.net/specs/openid-connect-core-1_0.html
    discovery: /.well-known/openid-configuration
```

**What the linter checks.** The linter checks `api/index.yaml` for `version: 1`, exactly one of `apis` or `noApi: true` with a reason, valid entries with unique YAML paths under `api/` that resolve to the declared type, and fails conformance for `standard` entries. It reports a missing declaration in conformance mode.

### Functional-requirement traceability <a href="#functional-requirement-traceability" id="functional-requirement-traceability"></a>

**Framework layout.** In a functionality file under `modules/core/functionalities/` or `modules/extensions/<id>/functionalities/`, set `api_operation_id` on the requirement to the operation’s `operationId`. For example, the following fields connect a service requirement to `GET /v1/items/{itemId}`.

```yaml
interaction: SERVICE_API
api_operation_id: retrieveItem
```

Check both directions. Can you find the operation for each published Service API requirement? For each operation, can you find the requirements that explain it? Several requirements can name the same operation. Check that the response schema and examples fulfil each statement.

The driver reads YAML front matter and checks operations under OpenAPI `paths`. A missing or unknown operation on a published Service API requirement is an error. So is an operation without a link. A provisional link produces a warning when no published requirement names the operation. Draft links let authors test a contract before publication. They provide no evidence of approval.

**Guide layout.** The rest of this section describes requirements in `spec/**/*.md` and their coverage file. Each requirement heading **MUST** use `### #<number> <title> (<level> <mutability> <verification>)`.

| Classifier | Allowed values |
| --- | --- |
| Level | `REQUIRED`, `RECOMMENDED`, `DRAFT`, `DEPRECATED` |
| Mutability | `IMMUTABLE`, `EXTENSIBLE`, `REPLACEABLE`, `INAPPLICABLE` |
| Verification | `OBSERVABLE`, `AUDITABLE` |

The next non-empty line **MUST** contain the canonical `govstack-...#req-<number>` identifier enclosed in backticks. The numbers **MUST** match. Body text **MUST** follow any optional `KF:` metadata lines. A child requirement that changes a parent **MUST** identify the parent with `extends` or `replaces` as the GovStack Specification Framework defines. Put the relationship and parent identifier inside the same pair of backticks.

**Coverage file.** In the guide layout, a BB declaring any API **MUST** provide `api/coverage.yaml` with `version: 1`. A repository with [`noApi: true`](#api-surface-inventory) **MUST NOT** contain this file.

- The `requirements` array **MUST** match active REQUIRED and RECOMMENDED identifiers exactly. Exclude DRAFT, DEPRECATED and INAPPLICABLE requirements. Use an empty array if none are active.
- The BB **MAY** include a separate `draftRequirements` array for some or all applicable DRAFT requirements. These mappings follow the same format but do not count towards active coverage. No promotion is needed to validate the API. State the intended level on promotion explicitly, even when the statement uses plain language.

**Mapping format.** Each entry **MUST** select exactly one disposition and its matching field. It **MUST NOT** contain an incompatible companion field.

| Disposition | Companion field |
| --- | --- |
| `operation` | `operations`, a non-empty list of operation IDs |
| `message` | `messages`, a non-empty list of message IDs |
| `external` | `reference`, an HTTP or HTTPS URL |
| `non-api` | `rationale`, a non-empty explanation of where to verify the requirement |
| `planned` | `issue`, an HTTP or HTTPS URL |

Values in `operations` and `messages` **MUST** be bare IDs. They **MUST** be unique across all canonical interfaces of the BB.

A REQUIRED requirement **MAY** use `non-api` when it still applies but the evidence lies outside the API contract. The rationale **MUST** identify where to check it, such as an audit procedure or policy document. This mapping grants no waiver and leaves the requirement applicable.

A `planned` entry **MUST NOT** count as coverage. In `requirements`, it **MUST** block full conformance until the requirement is implemented and the entry updated. In `draftRequirements`, it records a gap without blocking validation of current artifacts. Successful validation establishes neither requirement maturity nor software conformance or certification.

**Example (informative).** This independent example fails full conformance because an active requirement is still planned.

```yaml
version: 1
requirements:
  - id: "govstack-bb-registration-fr#req-1"
    disposition: operation
    operations:
      - createApplication
  - id: "govstack-bb-registration-fr#req-3"
    disposition: planned
    issue: https://github.com/GovStackWorkingGroup/example/issues/42
```

**Example (informative).** In the [registration walkthrough](../how-to-use-this-guide.md#work-through-one-interaction), the only requirement remains DRAFT.

```yaml
version: 1
requirements: []
draftRequirements:
  - id: "govstack-bb-registration-fr#req-2"
    disposition: operation
    operations:
      - retrieveApplication
```

**What the linter checks.** The linter checks requirement headings and identifiers under `spec/`. It checks that `api/coverage.yaml` lists each active requirement once, checks dispositions and referenced IDs, and flags planned entries. It reads OpenAPI operation IDs directly under `paths` and `webhooks` and AsyncAPI operation and message keys. It can report missing IDs for OpenAPI callbacks or Path Items linked by `$ref`. A reviewer checks that each mapping reflects the requirement and that each `non-api` rationale explains where to verify it.

### Passes the GovStack Spectral ruleset <a href="#passes-the-govstack-spectral-ruleset" id="passes-the-govstack-spectral-ruleset"></a>

Every BB API spec, including each example contract, **MUST** pass the exact GovStack Spectral ruleset version declared under the [declared guide conformance version](#declared-guide-conformance-version) for the machine-checkable rules applicable to its surface. The automated checks and their limits are described in the per-rule Verification details ([§1.9](../1-introduction.md#19-rule-enforcement-classes)) and the coverage manifest. Ruleset `0.4.0-draft` **MUST** cover the OpenAPI, CloudEvents, and AsyncAPI documentation rules recorded in its coverage manifest. Validation **MUST** fail when the declared ruleset artifact is unavailable or differs from the exact declared version. Tooling **MUST NOT** select “latest” or fall back by major/minor compatibility.

A finding that appears to contradict a rule page is a defect in the guide ([§1.5](../1-introduction.md#15-language)): report it so that the page or the ruleset is corrected by erratum, rather than editing the ruleset locally.

**What the linter checks.** The linter does not check this convention, and each linter release supports only its own ruleset version. A reviewer checks that CI runs the ruleset version the specification declares, and that findings contradicting a rule page are reported as defects in the guide.

### Declared guide conformance version <a href="#declared-guide-conformance-version" id="declared-guide-conformance-version"></a>

Each canonical specification file and example contract **MUST** declare `version` and `rulesetVersion` under `info.x-govstack-api-guide`. Use exact SemVer values. Both **MUST** be `0.4.0-draft` for this guide.

**Profile.** If present, `profile` **MUST** be `standard` (the default) or `legacy`. Validation tools **MUST** reject other values. A surface **MUST NOT** declare `legacy` unless it predates the BB's first guide pin and remains on that major version. New surfaces and new major versions **MUST NOT** declare it.

Declaring `profile: legacy` records the [§1.10 transition](../1-introduction.md#110-applicability-and-transition) for that API surface alone. The legacy profile reports findings about paths, names, headers, status codes, envelopes, security schemes (§13.2 to §13.6) and event addresses at informational severity. File layout, metadata, descriptions, examples, §13.1 security declarations and the version declaration remain enforced. The next major version closes the gaps and drops the declaration.

**Mixed repositories.** The [driver option `--profile legacy`](../guides/validating-your-spec.md#the-govstack-spectral-ruleset) affects the entire run. Use its results only for surfaces that declare `legacy`. Assess every other surface with a separate default run.

**Exceptions.** The optional `exceptions` array **MUST** contain objects with exactly these fields.

| Field | Value |
| --- | --- |
| `rule` | Core or draft profile rule ID, such as `13.5` |
| `scope` | RFC 6901 JSON Pointer into this document |
| `rationale` | Non-empty explanation |
| `record` | Absolute HTTPS URI of the approved public record |
| `reviewedBy` | Non-empty name of the approving authority |
| `reviewedAt` | Review date in `YYYY-MM-DD` format |
| `expiresAt` | Expiry date in `YYYY-MM-DD` format |

An exception **MUST** suppress only findings for the named rule at or below the declared scope. Repository conventions allow no exceptions. An expired or invalid entry **MUST** fail validation. Offline validation **MUST NOT** require dereferencing the record URI. A reviewer checks approval under [§1.6](../1-introduction.md#16-exception-process). An unapproved exception cannot excuse a departure from the rule.

**Example (informative).** A surface on the standard profile omits `profile`. The exception is an illustration: its `record` and `reviewedBy` values are placeholders. Until GovStack designates an approval authority, the reviewers of the specification decide whether to accept an exception, and `record` points to where that decision is written down ([§1.6](../1-introduction.md#16-exception-process)).

```yaml
info:
  x-govstack-api-guide:
    version: 0.4.0-draft
    rulesetVersion: 0.4.0-draft
    exceptions:
      - rule: "13.5"
        scope: /paths/~1v1~1reports~1download/get
        rationale: Published download links carry an access token in the query string until v2.
        record: https://github.com/GovStackWorkingGroup/example/issues/43
        reviewedBy: Registration BB specification reviewers
        reviewedAt: "2026-07-10"
        expiresAt: "2027-12-31"
```

**Example (informative).** A surface published before its BB first pinned the guide, still on that major version.

```yaml
info:
  x-govstack-api-guide:
    version: 0.4.0-draft
    rulesetVersion: 0.4.0-draft
    profile: legacy
```

**What the linter checks.** The linter flags a missing `x-govstack-api-guide` object, unsupported versions, an invalid `profile`, and exceptions that are malformed, duplicated, expired, or name an ID that is not a current core or profile rule. Exceptions are not applied while the declared versions differ from the linter's. A reviewer checks that exceptions are approved and that `legacy` is declared only for surfaces published before the BB pinned the guide.
