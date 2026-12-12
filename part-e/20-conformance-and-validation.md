---
description: "Repository conventions for BB API specifications: the canonical entrypoint, no divergent copies, the API surface inventory, functional-requirement traceability, the GovStack Spectral ruleset, and the declared guide conformance version."
---

# 20. Conformance and validation

{% hint style="info" %}
**Intent.** A BB repository declares its API surfaces, guide version, and requirement coverage in a form that tooling and reviewers can check.

**Applies to:** Universal. The conventions below govern a BB's repository. AsyncAPI documents, covered by the [draft profile](../profile-events/README.md), are checked by the linter with the AsyncAPI CLI (`@asyncapi/cli`) and the Spectral ruleset: see [Validating your spec](../guides/validating-your-spec.md).
{% endhint %}

## Repository conventions <a href="#repository-conventions" id="repository-conventions"></a>

These six conventions are requirements on a BB's repository, not API design rules, so they are not numbered rules. They are part of conformance ([§1.1](../1-introduction.md#what-this-guide-contains)). The linter checks five of them, and a reviewer checks what it cannot, including the sixth: that CI runs the Spectral ruleset version the specification declares. The GovStack Specification Framework owns repository layout and requirement metadata. These conventions are proposed to it and remain here until it adopts them.

Validation of each OpenAPI document itself is a rule: see [§2.1](../part-a/2-openapi-document-standards.md#21-openapi-31-required).

### One canonical OpenAPI entrypoint <a href="#one-canonical-openapi-entrypoint" id="one-canonical-openapi-entrypoint"></a>

In the absence of `api/index.yaml`, the canonical OpenAPI entrypoint **MUST** be located at `api/openapi.yaml`, in YAML. A BB with a custom canonical path or multiple independently versioned API surfaces **MUST** enumerate every surface in `api/index.yaml` using the [API surface inventory](#api-surface-inventory). Either discovery form **MUST** identify exactly one canonical artifact per surface. The legacy `api/swagger.yaml` and `api/swagger.json` names still used by some BBs are not canonical under the guide.

The canonical entrypoint **MAY** `$ref`-compose other repository files provided every reference resolves.

**What the linter checks.** The linter checks that the canonical entrypoint sits at the default path or is listed in the surface inventory as a YAML file under `api/`, that the file exists, and that no `swagger.yaml` or `swagger.json` remains. The base validator catches unresolved `$ref` links.

### No divergent OpenAPI copies <a href="#no-divergent-openapi-copies" id="no-divergent-openapi-copies"></a>

Other locations (`spec/.gitbook/assets/`, alternative filenames, JSON copies) **MUST NOT** contain divergent copies. OpenAPI snippets in markdown documentation **MUST** load by reference from a canonical file, not duplicate it.

An operation-free shared component library under `api/common/` is referenced support material, not a canonical API surface or a divergent copy.

An OpenAPI document under `api/examples/` that declares operations is an example contract: it illustrates how a deployment applies a canonical surface. It is not a canonical surface or a divergent copy and does not satisfy requirement coverage. Example contracts are validated under [§2.1](../part-a/2-openapi-document-standards.md#21-openapi-31-required). Operation-free component libraries there are support material.

A BB **MAY** retain historical contracts under `api/legacy/` when its documentation clearly identifies them as historical and separates them from the current API inventory. These archives are excluded from discovery of undeclared current surfaces; they do not describe the current contract. A file explicitly declared as a canonical surface or referenced by a canonical contract still participates in validation regardless of its directory.

**What the linter checks.** The linter flags OpenAPI documents found outside the declared surfaces, ignoring `api/legacy/`, `api/common/` support libraries and example directories. It does not compare file contents. A reviewer checks that documentation snippets load from the canonical file and that historical contracts are labelled.

### API surface inventory <a href="#api-surface-inventory" id="api-surface-inventory"></a>

If neither default file exists, the BB **MUST** provide `api/index.yaml`. The index **MUST** contain `version: 1` and exactly one of: a non-empty `apis` list, or `noApi: true` together with a non-empty `reason`.

A BB that uses only `api/openapi.yaml`, only `api/asyncapi.yaml`, or both default canonical paths **MAY** omit `api/index.yaml`.

An OpenAPI or AsyncAPI entry **MUST** contain `type` (`openapi` or `asyncapi`) and `path` (a unique, repository-relative YAML path inside `api/`), and every listed path **MUST** resolve to a canonical specification of the declared type. A surface governed directly by a recognised protocol standard **MAY** instead use `type: standard` with a non-empty `name`, an absolute HTTPS `reference` to its normative specification or profile, and an optional `discovery` value naming its standard discovery endpoint. For example, an OpenID Connect provider can point to the OIDC specification and `/.well-known/openid-configuration`; it does not need a synthetic OpenAPI description of standard protocol endpoints.

The `standard` inventory form is provisional while CFR issue [#7](https://github.com/GovStackWorkingGroup/cfr-architecture/issues/7) is under review. Until GovStack approves a registry or profile for recognised standards and their evidence, these entries **MAY** be used during advisory review but **MUST NOT** produce a passing conformance result. An arbitrary HTTPS reference is not proof that a surface implements the named standard.

`apis` and `noApi` **MUST NOT** coexist. `noApi: true` means that the BB exposes no service interface at all; it **MUST NOT** be used to mean only that no OpenAPI or AsyncAPI file exists. A repository with neither a discoverable contract nor an explicit `noApi` declaration is non-conformant.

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

Every GovStack requirement in `spec/**/*.md` **MUST** follow the GovStack Requirements Model. Its heading **MUST** use `### #<number> <title> (<level> <mutability> <verification>)`, where level is `REQUIRED`, `RECOMMENDED`, `DRAFT`, or `DEPRECATED`; mutability is `IMMUTABLE`, `EXTENSIBLE`, `REPLACEABLE`, or `INAPPLICABLE`; and verification is `OBSERVABLE` or `AUDITABLE`. The next non-empty line **MUST** contain its canonical `govstack-...#req-<number>` identifier, the two numbers **MUST** match, and body text **MUST** follow any optional `KF:` metadata lines. A child requirement that changes a parent **MUST** identify the parent with `extends` or `replaces` as defined by the GovStack Specification Framework.

Every BB that declares at least one API **MUST** provide `api/coverage.yaml` with `version: 1`. Its `requirements` array **MUST** match the active REQUIRED and RECOMMENDED requirement IDs exactly: no missing or extra IDs. This array is empty when there are no active requirements; validating an API contract does not require promoting DRAFT requirements. DRAFT is a level, not a strength, so a DRAFT requirement's body states the level it is intended to take when promoted and readers treat its RFC 2119 keywords as that intended obligation. DRAFT and DEPRECATED requirements, and requirements classified INAPPLICABLE, are not active coverage obligations. A repository that uses `noApi: true` under the [API surface inventory](#api-surface-inventory) **MUST NOT** contain `api/coverage.yaml`.

A BB **MAY** include a separate `draftRequirements` array for design traceability. Its entries use the same disposition and reference rules below, with IDs drawn only from applicable DRAFT requirements. This draft list can cover a subset of the draft requirements and does not satisfy an active coverage obligation. Validation reports that these are draft mappings; a successful artifact check does not establish requirement maturity, deployed implementation conformance, or Building Block certification.

Each coverage entry **MUST** select exactly one disposition and only its compatible companion field: `operation` with a non-empty `operations` list; `message` with a non-empty `messages` list; `external` with an HTTP(S) `reference`; `non-api` with a non-empty `rationale`; or `planned` with an HTTP(S) `issue`. `non-api` means the requirement is verified outside the service-interface contract; it is not the Requirements Model's formal `INAPPLICABLE` classifier. A disposition-incompatible companion field **MUST NOT** be present. Values in `operations` and `messages` **MUST** be bare operation or message IDs, and those IDs **MUST** be unique across all canonical surfaces declared by the BB. A `planned` disposition records an API gap and **MUST NOT** be interpreted as coverage; the presence of any `planned` entry in the active `requirements` array **MUST** make full conformance fail until the requirement is implemented and its disposition is updated. Planned work in `draftRequirements` is reported as a draft gap and does not block validation of the current API artifacts.

A REQUIRED requirement **MAY** use `non-api` when it remains applicable but its evidence lives outside the service-interface contract, for example in an audit procedure or policy artifact. The rationale **MUST** identify that verification boundary. `non-api` is traceability, not a waiver and not an `INAPPLICABLE` classification.

**Example (informative).**

```yaml
version: 1
requirements:
  - id: "govstack-bb-registration-fr#req-1"
    disposition: operation
    operations:
      - createApplication
  - id: "govstack-bb-registration-fr#req-2"
    disposition: planned
    issue: https://github.com/GovStackWorkingGroup/example/issues/42
```

**Example (informative).** A specification whose requirements remain DRAFT:

```yaml
version: 1
requirements: []
draftRequirements:
  - id: "govstack-bb-registration-fr#req-1"
    disposition: operation
    operations:
      - retrieveApplication
```

**What the linter checks.** The linter checks requirement headings and identifiers under `spec/`, then that `api/coverage.yaml` lists each active requirement once with a valid disposition and existing operation or message IDs, and flags planned entries. A reviewer checks the dispositions are truthful and `non-api` rationales name the verification boundary.

### Passes the GovStack Spectral ruleset <a href="#passes-the-govstack-spectral-ruleset" id="passes-the-govstack-spectral-ruleset"></a>

Every BB API spec, including each example contract, **MUST** pass the exact GovStack Spectral ruleset version declared under the [declared guide conformance version](#declared-guide-conformance-version) for the machine-checkable rules applicable to its surface. The automated checks and their limits are described in the per-rule Verification details ([§1.9](../1-introduction.md#19-rule-enforcement-classes)) and the coverage manifest. Ruleset `0.4.0-draft` **MUST** cover the OpenAPI, CloudEvents, and AsyncAPI documentation rules recorded in its coverage manifest. Validation **MUST** fail when the declared ruleset artifact is unavailable or differs from the exact declared version; tooling **MUST NOT** select “latest” or fall back by major/minor compatibility.

A finding that appears to contradict a rule page is a defect in the guide ([§1.5](../1-introduction.md#15-language)): report it so that the page or the ruleset is corrected by erratum, rather than editing the ruleset locally.

**What the linter checks.** The linter does not check this convention, and each linter release supports only its own ruleset version. A reviewer checks that CI runs the ruleset version the specification declares, and that findings contradicting a rule page are reported as defects in the guide.

### Declared guide conformance version <a href="#declared-guide-conformance-version" id="declared-guide-conformance-version"></a>

Each canonical specification file and example contract **MUST** declare the exact guide and ruleset versions it targets in the `info`-level `x-govstack-api-guide` object using `version` and `rulesetVersion`, each an exact SemVer value rather than a range. For this version of the guide both values **MUST** be `0.4.0-draft`. An optional `profile` member **MUST** be either `standard` (the default when absent) or `legacy`, and validation tooling **MUST** reject any other value. A surface **MUST NOT** declare `legacy` unless it was published before its BB first pinned the guide and remains on that same major version under [§1.10](../1-introduction.md#110-applicability-and-transition); a new surface or a new major version **MUST NOT** declare it. An optional `exceptions` array **MUST** contain objects with exactly these fields: `rule` (the ID of a core or profile rule, such as `13.5`), `scope` (RFC 6901 JSON Pointer into the declaring document), `rationale` (non-empty explanation), `record` (absolute HTTPS URI for the approved public record), `reviewedBy` (non-empty approving authority), `reviewedAt` (calendar date `YYYY-MM-DD`), and `expiresAt` (calendar date `YYYY-MM-DD`). An exception **MUST** suppress only findings of the rule it names, at or below its declared scope. Repository conventions take no exceptions: the linter reports an exception that names one as invalid. An expired entry or an entry with an invalid field **MUST** fail validation rather than suppress the rule. Whether an exception is approved under [§1.6](../1-introduction.md#16-exception-process) is for a reviewer to judge: an exception that the reviewer finds is not approved does not excuse the departure from the rule. Offline validation **MUST NOT** require dereferencing the record URI.

Declaring `profile: legacy` records that the ruleset's legacy profile reports wire-contract rules (paths, names, headers, status codes, envelopes, security schemes under §13.2 to §13.6, event addresses) at informational severity for that surface, while documentation rules (file layout, metadata, descriptions, examples, security declarations under §13.1, and this declaration) stay enforced. It is the machine-readable form of the transition in [§1.10](../1-introduction.md#110-applicability-and-transition): the wire-contract gaps are closed in the next major version, where the declaration is dropped.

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
