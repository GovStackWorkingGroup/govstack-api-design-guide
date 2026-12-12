---
description: "The commands to run against a BB's OpenAPI or AsyncAPI file, and what each one does and does not check."
---

# Validating your spec

Run these checks in a Building Block (BB) specification repository. They
validate the declared API files, not a running implementation.

## Prerequisites

The commands assume a checkout of the BB specification repository. Check out
the [guide repository](https://github.com/jeremi/govstack-api-design-guide) as
its `api-design-guide/` subdirectory, using a revision that matches the exact
guide and ruleset versions declared by your specification. This version of the guide
uses `0.4.0-draft` for both. Run every command on this page from the BB repository
root. If you find a defect in the guide or its linter, report or fix it in the
guide repository, because a change made to the copy in `api-design-guide/` does
not flow back.

The driver requires Node.js 20 or newer and npm. It also requires the base
validator for each declared surface: Python, uv, and
`openapi-spec-validator` for OpenAPI, and the `asyncapi` executable from
`@asyncapi/cli` for AsyncAPI. Ensure that the uv tool and npm global executable
directories are on `PATH`. Installing the linter dependencies does not install
these validators.

## The GovStack Spectral ruleset <a href="#the-govstack-spectral-ruleset" id="the-govstack-spectral-ruleset"></a>

Use the full driver for normal specification work. Install the validators for
the surfaces the BB declares and the linter, then run the driver:

```bash
uv tool install openapi-spec-validator==0.9.0  # OpenAPI surfaces, one-time setup
npm install --global @asyncapi/cli@6.0.2       # AsyncAPI surfaces, one-time setup
npm --prefix api-design-guide/linter ci
node api-design-guide/linter/cli.mjs --repo-root .
```

The driver discovers the canonical files from the default paths or
`api/index.yaml`. It checks the repository layout and `api/coverage.yaml`, runs
the applicable base validators, lints canonical and example contracts, and
checks the guide declaration and exceptions described in the
[declared guide conformance version](../part-e/20-conformance-and-validation.md#declared-guide-conformance-version)
repository convention.
The same checks are available to CI through `linter/action.yml`.

### Read the result

Fix errors and review every warning and informational finding. With the default
`--fail-on error`, `PASS` means that no error-level finding remains. It can
still include findings at lower severities. Exit code `1` means that a finding
met the configured threshold. A finding on a numbered rule starts with two
brackets, such as `[2.1][M]`: the rule number, then the rule's `class` from
`rules.yaml` (`M`, `R` or `M+R`). The class does not change the rule's level.
For an `M+R` rule, the Verification details also require semantic review.
Findings for good practice are labelled as advice
and never fail a run, whatever the threshold. Exit code `2` means that
validation could not complete.

## Run one check on its own

To diagnose a single finding, run one of these after the setup above.

**OpenAPI structural validation:**

```bash
openapi-spec-validator api/openapi.yaml
```

This checks that the entrypoint is structurally valid for its declared qualified OpenAPI 3.1 patch and that its references resolve. It is the mechanical check behind [§2.1](../part-a/2-openapi-document-standards.md#21-openapi-31-required).

**AsyncAPI structural validation:**

```bash
asyncapi validate api/asyncapi.yaml
```

This checks that the file is a structurally valid AsyncAPI 3 document. It is the mechanical check behind [§3.4](../profile-events/3-asyncapi-document-standards.md#34-passes-an-asyncapi-validator) in the draft profile.

**The guide's Spectral checks:**

```bash
npx --prefix api-design-guide/linter spectral lint -r api-design-guide/linter/ruleset.yaml api/openapi.yaml
```

Direct Spectral execution omits the driver's repository, coverage, base
validator, exact-version, and exception-suppression checks. Use it to diagnose
a ruleset finding, not as a substitute for the full driver. Running Spectral without `-r` applies
only Spectral's built-in rules, not the GovStack ruleset. The
[`linter` reference](../linter/README.md) documents profiles, exceptions, and
other options.

## What a passing run means

Each numbered rule has **Verification details**, explained in
[§1.9](../1-introduction.md#19-rule-enforcement-classes). After the driver
passes, read them for every applicable rule and perform the stated manual
specification checks. A clean driver run does not establish deployed behaviour
or complete conformance: run-time behaviour is verified against an
implementation, outside this procedure ([§1.8](../1-introduction.md#18-layering-what-this-guide-constrains)).
A passing run can include findings suppressed by declared exceptions. A reviewer
decides whether each exception is accepted ([§1.6](../1-introduction.md#16-exception-process)).
