# GovStack API lint

The GovStack Spectral ruleset and lint tooling for the
[Cross-BB API Design Guide](../README.md). This is the mechanical enforcement
behind the repository convention
[passes the GovStack Spectral ruleset](../part-e/20-conformance-and-validation.md#passes-the-govstack-spectral-ruleset).
It implements guide version **0.4.0-draft** (`guide_version` in
[coverage.yaml](coverage.yaml)). The ruleset has its own version, `version` in
[package.json](package.json), which is also `0.4.0-draft`. Each spec declares
both: the guide version as `version` and the ruleset version as
`rulesetVersion`. During the `0.x` drafts the ruleset is released with the guide
version it implements, and the driver accepts exactly that pair.

## Reference examples

The [read-only starter](../examples/framework/README.md) pairs one Service API operation with a draft requirement. Run it from the guide root with `node linter/cli.mjs --repo-root examples/framework --layout framework`.

The [OpenAPI example](tests/golden/openapi-golden.yaml) and
[AsyncAPI example](tests/golden/asyncapi-golden.yaml) pass the default ruleset.
Start with `getRegistrant` for an HTTP read, `sendRegistrantRegistered` for
an event or `sendDeregistrationRejected` for a rejected command.

The examples resolve `$ref` links against [shared test components](tests/common/README.md).
If you adapt an example, point those links at the pinned schemas in your BB repository.

## Quick start

Run the driver from the BB repository root:

```bash
node api-design-guide/linter/cli.mjs --repo-root .
```

Install the linter dependencies first with
`npm --prefix api-design-guide/linter ci`, together with the base validator for
each API surface you declare.
[Validating your spec](../guides/validating-your-spec.md) gives the
prerequisites, the setup commands and how to read the result. In CI, use the
action under [CI](#ci) instead.

For multiple API surfaces, declare every document explicitly in
`api/index.yaml`:

```yaml
version: 1
apis:
  - type: openapi
    path: api/public-openapi.yaml
  - type: asyncapi
    path: api/events-asyncapi.yaml
  - type: standard
    name: OpenID Connect
    reference: https://openid.net/specs/openid-connect-core-1_0.html
    discovery: /.well-known/openid-configuration
```

The `standard` form is provisional. It is useful in advisory mode, but blocks
conformance until GovStack approves a recognised-standard registry or profile;
an HTTPS reference alone is not treated as conformance evidence.

A BB with no API surface must say so explicitly instead of keeping empty spec
placeholders:

```yaml
version: 1
noApi: true
reason: This BB publishes reusable components only.
```

For a framework repository with a local Service API, select `--layout framework`.
This checks `resources/api.yml` against `api_operation_id` in the YAML front matter
of core and extension functionality files. It replaces the guide inventory and
coverage checks. It keeps base validation, Spectral, duplicate detection and
version checks. An operation linked only to provisional requirements produces
a warning. Check publication status separately. Do not pass file overrides.

The default guide layout runs the following checks.

1. **File-tree checks**: `api/index.yaml` or canonical entrypoints,
   declaration/type consistency, legacy `swagger.*` names, and undeclared or
   divergent spec copies (the repository conventions
   `one-canonical-openapi-entrypoint`, `no-divergent-openapi-copies` and
   `api-surface-inventory`, and profile rules 3.2 and 3.3). Clearly documented
   historical contracts under `api/legacy/` are excluded from current-surface
   discovery; explicit declarations and canonical references still undergo
   validation.
2. **Requirement coverage** (repository convention
   `functional-requirement-traceability`): every active CFR-formatted REQUIRED or
   RECOMMENDED requirement under `spec/**/*.md` must have one disposition in
   `api/coverage.yaml`. DRAFT, DEPRECATED, and INAPPLICABLE requirements are
   not active coverage obligations. `requirements: []` is valid when there are
   no active requirements. An optional `draftRequirements` array maps only
   applicable DRAFT requirements using the same disposition shapes; it does
   not replace active coverage. Mapped operation/message identifiers must
   exist and be unambiguous in either list. Draft-only runs and draft mappings
   carry explicit notices: passing checks validates API artifacts, not
   requirement maturity, deployed implementation conformance, or certification.
3. **Base validators** (rule 2.1 for OpenAPI, profile rule 3.4 for AsyncAPI):
   `openapi-spec-validator` and `@asyncapi/cli validate` are mandatory in
   conformance mode.
4. **The Spectral ruleset**: rules across both surfaces (OpenAPI 3.1,
   AsyncAPI 3). Spectral auto-detects the document type.
5. **Declared exceptions** (repository convention
   `declared-guide-conformance-version`): a well-formed, unexpired exception
   suppresses the findings of the core rule or draft-profile rule it names. It
   applies only at or below its RFC 6901 JSON Pointer scope. A human reviewer
   judges whether the exception is approved. Driver findings, convention
   findings and advice findings cannot be suppressed.

Complete OpenAPI and AsyncAPI example contracts under `api/examples/` go
through steps 3 to 5 and count toward `--fail-on` like canonical files. They
are not API surfaces: they are excluded from divergent-copy discovery and do not
satisfy requirement coverage. Operation-free component libraries there are
skipped. With `--openapi` or `--asyncapi`, the driver lints only the named files.

Flags: `--layout guide|framework` (default `guide`), `--openapi <path>`, `--asyncapi <path>`,
`--profile standard|strict|legacy` (default `standard`; see
[Profiles](#profiles)), `--strict` (alias of `--profile strict`; combining it
with another `--profile` is an operational error), `--ruleset <file>`
(overrides the profile's ruleset file), `--mode conformance|advisory`, `--fail-on error|warn|info|never` (default
`error`), `--format text|json`, and `--skip-validators`; `--help` prints the usage. Conformance mode is
the default and rejects missing or skipped base validators. Advisory mode can
use `--skip-validators` for local ruleset review. Exit codes: `0` clean or
below threshold, `1` findings at or above `--fail-on`, `2` operational error.
Advice findings never count toward `--fail-on`, in any mode or profile (see
[What a finding reports against](#what-a-finding-reports-against)).

Suppressed JSON findings include the `record` URI of every exception that
covers them in `exceptionRecords`. The existing `exceptionRecord` field retains the first
URI for compatibility. Text output also lists all records when a deduplicated
finding requires more than one scoped exception.

Every spec must declare the exact guide and ruleset version. Exceptions use
the following shape. `record` must be HTTPS, dates use `YYYY-MM-DD`, and
`scope` must be an RFC 6901 JSON Pointer (the empty string means the root).

```yaml
info:
  x-govstack-api-guide:
    version: 0.4.0-draft
    rulesetVersion: 0.4.0-draft
    profile: standard            # optional: standard (default) or legacy
    exceptions:
      - rule: "13.5"
        scope: /paths/~1legacy~1export/get
        rationale: Deployed batch clients send the access token as a query parameter until their 2027 upgrade.
        record: https://example.gov/decisions/API-42
        reviewedBy: GovStack API review group
        reviewedAt: "2026-12-01"
        expiresAt: "2027-12-31"
```

`rule` names a core rule id or a draft-profile rule id, as a quoted string.
YAML reads an unquoted `5.10` as the number 5.1. An exception covers
every finding that its rule owns, including checks whose name carries a retired
number: an exception on `13.5` covers `govstack-8.1` findings. A number that is
not a current rule, such as `8.1` or `20.3`, is rejected as a `guide-exception`
finding.

Repository conventions take no exceptions. An exception whose `rule` is a
convention anchor, such as `declared-guide-conformance-version`, is rejected as
a `guide-exception` finding and suppresses nothing. This includes the Spectral
checks that a convention owns. Advice findings never need an exception, because
they never fail a run.

The driver checks only that an exception is well formed and unexpired. A human
reviewer judges whether it is approved, from its `record`.

The optional `profile` member accepts `standard` or `legacy`; any other value
is a `guide-profile` driver finding (error in conformance, warn in advisory). The driver
compares it with the run profile: a surface declaring `legacy` linted without
`--profile legacy` gets an info finding suggesting it, and a `--profile legacy`
run on a surface that does not declare `profile: legacy` gets a warning.

You can also run Spectral directly, from the BB repository root:

```bash
npx --prefix api-design-guide/linter spectral lint -r api-design-guide/linter/ruleset.yaml api/openapi.yaml
npx --prefix api-design-guide/linter spectral lint -r api-design-guide/linter/strict.yaml api/openapi.yaml  # opt-in noisy heuristics
npx --prefix api-design-guide/linter spectral lint -r api-design-guide/linter/legacy.yaml api/openapi.yaml  # wire-contract rules at info
```

Direct Spectral runs skip the driver's repository, coverage, base validator,
exact-version and exception checks.

## Profiles

| profile | ruleset | use |
| --- | --- | --- |
| `standard` | `ruleset.yaml` | default; CI gating |
| `strict` | `strict.yaml` | `ruleset.yaml` plus the opt-in noisy heuristics |
| `legacy` | `legacy.yaml` | a surface published before its BB pinned the guide |

`legacy.yaml` extends `ruleset.yaml` and lowers every **wire-contract** check
to `info`: checks whose remedy would change the public wire contract. The
classification reads the number in the check name, suffixed variants
included: check names numbered in sections 5 to 19 are wire-contract, except
`govstack-7.13`, `govstack-7.14`, `govstack-7.21`, `govstack-13.1` and
`govstack-18.1`, and so is `govstack-2.6-version` (duplicated URL version
segments). **Documentation** checks (check names numbered in sections 2, 3, 4
and 20, except `govstack-2.6-version`, plus the five named above) keep their
normal severity. A legacy surface declares `profile: legacy` under the
[declared guide conformance version](../part-e/20-conformance-and-validation.md#declared-guide-conformance-version)
convention and stays on its current major version (§1.10). Its wire findings are reported but
do not fail the run. `legacy.yaml` is generated: after adding or removing a
rule, run `node scripts/gen-legacy-profile.mjs`. `tests/profiles.test.mjs`
fails until you do.

## What a finding reports against

Every finding, from Spectral or from the driver, belongs to one of four kinds
of check:

| kind | what it reports against | message prefix | can fail a run |
| --- | --- | --- | --- |
| `rule` | a numbered core rule on a chapter page | `[<rule id>][<class>]` | yes |
| `profile` | a numbered rule of the draft profile in [profile-events/](../profile-events/README.md) | `[<rule id>][<class>]` | yes |
| `convention` | a repository convention on the [chapter 20 page](../part-e/20-conformance-and-validation.md#repository-conventions) | `[convention]` | yes |
| `advice` | a good-practice item on a chapter page, or a statement proposed for the GovStack CFR ([appendix/proposed-for-cfr.md](../appendix/proposed-for-cfr.md)) | `[advice]` | no |

The repository conventions are not numbered rules. The linter still enforces
them: the driver checks `one-canonical-openapi-entrypoint`,
`no-divergent-openapi-copies`, `api-surface-inventory` and
`functional-requirement-traceability`, and the Spectral checks `govstack-20.3`
and `govstack-20.3-exceptions` belong to `declared-guide-conformance-version`.
`passes-the-govstack-spectral-ruleset` is the run itself and has no check.

Advice checks run at `warn` at most, in every profile
(`tests/profiles.test.mjs` enforces this), and the driver never counts them
toward `--fail-on`. When a run has advice findings, the summary line gives
their number.

Check names did not change when the guide was cut to its core in
0.4.0-draft. A check keeps the 0.3.0 rule number in its name, so pinned CI
configurations, Spectral overrides and fixture directories keep working. The
name therefore no longer says which rule a check reports against:
`govstack-8.1` belongs to rule 13.5, because 0.3.0 rule 8.1 is now part of
13.5. [coverage.yaml](coverage.yaml) is the mapping. Each check has exactly one
owner there: an entry in `rules`, `profile_rules` or `conventions`, or one
entry in `advisory_checks`. The driver builds its mapping from that file. The
message prefix and the `documentationUrl` of each check name the same owner.

Findings in `--format json` carry these fields:

- `guideRule`: the owning core or profile rule id, or `null` for advice,
  conventions and checks from a custom ruleset.
- `kind`: `rule`, `profile`, `convention` or `advice`, or `null` for a check
  from a custom ruleset.
- `convention`: the convention anchor when `kind` is `convention`, else `null`.

The JSON `summary` adds an `advice` count. Text output labels each finding
`(§13.5)`, `(profile §3.2)`, `(convention: api-surface-inventory)` or
`(advice)`.

A custom ruleset passed with `--ruleset` may name its own checks freely, except
that the `govstack-` prefix is reserved: a `govstack-*` check that has no owner
in coverage.yaml stops the run as an operational error (exit `2`). A check
outside that prefix has no guide owner and counts toward `--fail-on` by its
severity.

## Rule naming and severities

Spectral checks are named `govstack-<0.3.0 rule id>` (suffixed when one rule
needs several checks, e.g. `govstack-7.14-baseline-errors`). Every message
starts with one of the three prefixes above and every check carries a
`documentationUrl` pointing at the section of the guide that owns it.

Severity policy (mechanical, no judgment):

- Fully checkable rules inherit their RFC 2119 strength: MUST → `error`,
  SHOULD → `warn`, MAY → `info`.
- Proxy checks (the linter verifies an automatable stand-in, not the whole
  rule) run one notch lower, so an imperfect heuristic never blocks at
  `error`. Each fragment comments on what its proxies do *not* verify.
  The `govstack-5.4` shallow-path depth check is advice and stays at `warn`.
  Its partial coverage concerns identifying fixed literal IDs, and genuine
  depth deviations remain warnings.
- Noisy heuristics (pluralization, verb detection, personal-data and
  business-identifier header scans, copy-paste detection) ship only in
  `strict.yaml` (8 checks, opt-in, `warn`).
- Advice checks never run above `warn`.
- The legacy profile overrides these severities for wire-contract rules only
  (see [Profiles](#profiles)).

Examples of how the policy applies:

- `govstack-12.10` (`fields` parameter shape and its `400` response),
  `govstack-15.8-callbacks` (a request body `callbackUrl` needs a `callbacks`
  object), `govstack-4.7` (shape of `x-govstack-use-case` and
  `x-govstack-pii`) and `govstack-4.7-pii-apikey` (no apiKey scheme on an
  operation marked `x-govstack-pii: true`) are exact MUST checks at `error`.
- `govstack-5.3` (lower-case kebab-case path segments), `govstack-5.11` (no
  trailing slash on a path key other than `/`) and `govstack-5.6` (camelCase
  query parameter names, reported against rule 9.2) are exact MUST checks at
  `error`. A path segment outside the §5.10 standard endpoints, or any query
  parameter name, whose spelling an external standard fixes needs a declared
  exception on its rule, because the linter cannot tell an adopted name from
  an owned one.
- `govstack-5.2` and `govstack-5.7` (plural collection names and no verbs in
  CRUD paths, both reported against the MUST rule 5.2) are strict-only
  heuristics at `warn`. A stand-alone singular resource such as `/v1/profile`
  is reported too, and a reviewer decides.
- `govstack-15.8` (no header or query parameter named like `callback`) and
  `govstack-15.8-format` (`callbackUrl` declares `format: uri`, a stand-in for
  the https MUST) are proxies at `warn`.
- `govstack-8.8` (business identifiers, tenant ids, callback URLs and personal
  identifiers in header names, reported against rule 8.5) is a strict-only
  `warn`.

The `govstack-14.1` check covers the whole of rule 14.1, including the
`Idempotency-Key` header obligation, so a missing idempotency key produces one
finding. Deliberate overlaps to be aware of:
a callback header fires both `govstack-15.8` and the strict
`govstack-8.8`; `govstack-4.7-pii-apikey` and `govstack-13.6` can both flag an
apiKey-protected data operation.

## Scope and known limits

Each rule's selectors determine its scope. Rules targeting
`components.schemas` inspect unreferenced schemas too; checks rooted in
operations do not apply operation context to unused reusable parameters,
request bodies, or responses merely because those components exist.

The §9.2 selector exemption recognises actual `sort` and `fields` query
parameters and request-body properties, including resolved file references.
A selector reached under another name can still receive a casing finding.
The §9.8 exemption applies only when that selector enum is never emitted in
a response, callback, webhook, or event. The §12.10 parameter check does not
recognise a `fields` parameter reached through an external-file `$ref`.
These are proxy limits, not additional restrictions on valid API designs.

The `govstack-20.1-schema-types` check (rule 2.1) supplements the mandatory
base validators. It
checks the standard JSON Schema 2020-12 and OpenAPI 3.1 base dialects;
an explicitly declared custom dialect remains the responsibility of its own
validator. Passing this type check alone is not full schema validation.

The §7.2 creation rule requires semantic review: arbitrary operation names do
not prove whether a request creates a resource or starts asynchronous work.
The linter checks declared `201` headers and `202` content and headers, but a
clean run cannot establish that the chosen status matches the operation's
meaning. The coverage manifest records these rules as partial coverage.

## Coverage

[coverage.yaml](coverage.yaml) maps every core rule, profile rule and
repository convention to its enforcement status, and names the owner of every
check. It is the scope contract, machine-checked by `tests/coverage.test.mjs`
in both directions. It has four sections: `rules` (the core rules),
`profile_rules` (the draft profile), `conventions` (the repository
conventions, keyed by their anchor) and `advisory_checks` (one entry per advice
check, with the page and anchor where the reader finds its text). Entries in
the first three sections carry a `status`:

| status | meaning |
| --- | --- |
| `implemented` | fully checked by the listed Spectral rules |
| `partial-proxy` | an automated proxy is checked; the detail says what is not |
| `driver` | checked by `cli.mjs`, not Spectral |
| `strict-only` | noisy heuristic, ships only in `strict.yaml` |
| `needs-context` | needs an external registry, common artifact, or comparison input |
| `runtime` | constrains wire behaviour; test-harness territory |
| `human` | review or governance judgment |
| `informative` | non-normative guide entry |

Entries in the first three sections have two text fields. `note` is
maintainer evidence and is never rendered. `detail` is the reader text that
`scripts/generate-verification.mjs` writes as the Verification details of each
numbered rule in the chapter and profile pages. Conventions render nothing. It is one
paragraph and is rejected if it contains an em dash, the word "proxy", a
Spectral rule name, a JavaScript file name, `functions/`, or a blank line.

Cross-version breaking changes (rule 18.4) are diff territory, not lint
territory: run [oasdiff](https://github.com/oasdiff/oasdiff) against the
previously published OpenAPI version.

## CI

`action.yml` is a composite GitHub Action wrapping the driver. Minimal usage
in a BB repo:

```yaml
- uses: actions/checkout@v7
- uses: GovStackWorkingGroup/govstack-api-design-guide/linter@<ref>
  with:
    fail-on: error
```

For a framework contract, add `layout: framework` under `with`. Pin the action
to a revision that supports this input.

This repository's own workflow (`.github/workflows/checks.yml`) runs the
linter's test suite, the golden-file validation, and the guide's index and link
checks. Empty legacy
placeholders are not conformant.

## Development

```bash
npm test   # fixtures, functions, driver, coverage, golden, and harness
```

Every Spectral rule has `tests/fixtures/<rule-name>/{fail,pass}.yaml`: the
runner lints both with the full bundled ruleset and asserts the rule fires on
`fail.yaml` and not on `pass.yaml`. When a guide rule changes, update the rule,
its fixtures, and its `coverage.yaml` entry together. The drift checks fail
otherwise. Shared custom functions live in `functions/` (API reference in
[functions/README.md](functions/README.md)); section-specific ones are
prefixed `sNN-`.

The ruleset is plain Spectral format, so it also runs under
[vacuum](https://github.com/daveshanley/vacuum) (v0.29+) for a faster CI
alternative; the driver only shells out to Spectral.
