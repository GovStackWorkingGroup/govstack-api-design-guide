---
description: "Choose a validation command for a new API, a published contract or a standard-defined interface."
---

# Validating your spec

Validate the API files from the root of your Building Block (BB) specification repository. These checks do not exercise a running implementation.

## Prerequisites

1. Check out the [guide repository](https://github.com/GovStackWorkingGroup/govstack-api-design-guide) under `api-design-guide/` in the BB repository. Choose a revision matching the guide and ruleset versions in the specification. Both are `0.4.0-draft` for this guide.
   Use a pinned submodule if your team shares the checkout. For a local clone, add `/api-design-guide/` to `.git/info/exclude` or the BB’s `.gitignore` so you do not commit a second copy.
2. Install [Node.js](https://nodejs.org/) 20 or newer and [npm](https://docs.npmjs.com/). For OpenAPI, also install Python and [uv](https://docs.astral.sh/uv/).
3. Install [openapi-spec-validator](https://github.com/python-openapi/openapi-spec-validator) for OpenAPI and the [AsyncAPI CLI](https://github.com/asyncapi/cli) for AsyncAPI as applicable. Make sure the uv tool and npm global executable directories you use are on `PATH`.

   ```bash
   uv tool install openapi-spec-validator==0.9.0  # OpenAPI only
   npm install --global @asyncapi/cli@6.0.2       # AsyncAPI only
   ```

## The GovStack Spectral ruleset <a href="#the-govstack-spectral-ruleset" id="the-govstack-spectral-ruleset"></a>

The driver runs [Spectral](https://github.com/stoplightio/spectral), the [base validators](../appendix/references.md#tools) and repository checks together. Install the linter dependencies from the BB repository root.

```bash
npm --prefix api-design-guide/linter ci
```

### Choose the validation command

**Framework layout.** For a single Service API in `resources/api.yml` with requirements in module functionality files, use this command.

```bash
node api-design-guide/linter/cli.mjs --repo-root . --layout framework
```

Check the [links in both directions](../part-e/20-conformance-and-validation.md#functional-requirement-traceability). Fix unknown operation names and inspect warnings about provisional requirements. You can try the command with `--repo-root api-design-guide/examples/framework` to see one draft requirement linked to a read operation. This layout rejects `api/index.yaml` and explicit file flags.

**Guide layout.** For `api/openapi.yaml`, `api/asyncapi.yaml` or an inventory, use the default command. This includes a BB declaring `noApi: true`.

```bash
node api-design-guide/linter/cli.mjs --repo-root .
```

**One adopter contract.** To investigate a single OpenAPI document in the guide layout, give its path relative to the BB root.

```bash
node api-design-guide/linter/cli.mjs --repo-root . --openapi api/examples/adopter.yaml
```

This skips discovery of other documents and divergent copies. The driver still checks repository coverage against the selected document. Use the structural validator below for a standalone file without a BB repository.

**Published APIs.** Start with the command for your layout. Use the [transition rules](../1-introduction.md#110-applicability-and-transition) to decide when to address each finding and the [exception process](../1-introduction.md#16-exception-process) for departures from a mandatory rule.

For a surface [eligible for `profile: legacy`](../part-e/20-conformance-and-validation.md#declared-guide-conformance-version), the declaration alone does not select the legacy ruleset. To report findings about the existing wire contract at informational severity, use this command.

```bash
node api-design-guide/linter/cli.mjs --repo-root . --profile legacy
```

**Mixed repositories.** Run both commands with `--format json` and compare findings by file. The legacy option affects the whole run. Use the legacy results only for files that declare `legacy` and the default results for every other file. A passing legacy run can hide errors in a new API.

**Interfaces governed by a recognised standard.** If the [inventory](../part-e/20-conformance-and-validation.md#api-surface-inventory) contains `type: standard`, conformance validation fails while this form is provisional. Use this command for advisory review.

```bash
node api-design-guide/linter/cli.mjs --repo-root . --mode advisory
```

An advisory pass cannot establish conformance to the guide or the external standard.

### What the driver checks

The driver checks the chosen layout and its requirement links, runs
the applicable base validators, lints canonical and example contracts, and
checks the guide declaration and exceptions described in the
[declared guide conformance version](../part-e/20-conformance-and-validation.md#declared-guide-conformance-version)
repository convention.
The same checks are available to CI through `linter/action.yml`.

### Read the result

- **Exit 0.** With the default `--fail-on error`, `PASS` means no error-level finding remains. Review warnings and informational findings too.
- **Exit 1.** A finding met the configured threshold. Correct errors in the specification within the transition rules, then run the driver again. If the finding contradicts a rule, report it in the guide repository.
- **Exit 2.** Validation could not complete. Resolve the reported problem before interpreting the result.

Use the rule number in the finding to open the rule. For example, `[16.2][M]` points to [§16.2](../part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required). The `M` describes the automated check. Read the rule’s **Verification** details to see what still needs review or testing. Good practice findings are labelled as advice.

## Run one check on its own

To diagnose a single finding, run one of these after the setup above.

**OpenAPI structural validation**

```bash
openapi-spec-validator api/openapi.yaml
```

This checks the structure and references of the OpenAPI document. The full driver also checks which OpenAPI patches the guide accepts under [§2.1](../part-a/2-openapi-document-standards.md#21-openapi-31-required).

**AsyncAPI structural validation**

```bash
asyncapi validate api/asyncapi.yaml
```

This checks that the file is a structurally valid AsyncAPI 3 document. It is the mechanical check behind [§3.4](../profile-events/3-asyncapi-document-standards.md#34-passes-an-asyncapi-validator) in the draft profile.

**The guide's Spectral checks**

```bash
npx --prefix api-design-guide/linter spectral lint -r api-design-guide/linter/ruleset.yaml api/openapi.yaml
```

Keep `-r` to select the GovStack ruleset explicitly. Direct Spectral execution omits the driver's repository, coverage, base
validator, exact-version, and exception-suppression checks. Use it to diagnose
a ruleset finding. Run the full driver again before review. The
[`linter` reference](../linter/README.md) documents profiles, exceptions, and
other options.

## What a passing run means

Use the [spec editor checklist](spec-editor-checklist.md) to review the API from a client's perspective. Each rule's [verification details](../1-introduction.md#19-rule-enforcement-classes) identify the remaining checks. For example, the driver can find an operation ID in a coverage mapping. A reviewer checks that the operation fulfils the requirement.

A passing run can include findings suppressed by declared exceptions. A reviewer decides whether each [exception](../1-introduction.md#16-exception-process) is accepted. A passing run alone cannot establish complete conformance. Check runtime behaviour against an implementation.
