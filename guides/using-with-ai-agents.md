---
description: "How a coding agent uses rules.yaml and the guide's pages, and an instruction block for a BB repository's AGENTS.md."
---

# Using this guide with AI agents

A coding agent working in a BB repository can use the guide through its machine-readable index, `rules.yaml`, and an instruction block in the repository's `AGENTS.md` or `CLAUDE.md`.

## In the repository

The paths below assume a checkout of `jeremi/govstack-api-design-guide` placed at `api-design-guide/` inside the BB repository.

`rules.yaml` at the root of the guide repository (`api-design-guide/rules.yaml`) is the machine-readable index of every rule. It holds two sets: the core rules under `rules`, and the rules of the [draft profile](../profile-events/README.md) under `profile_rules`. Each entry gives the rule ID, level (`MUST`, `SHOULD`, `MAY`, or null for an informative entry), the API kinds it applies to (`read`, `write`, `events`, `deployment`, as [§1.11](../1-introduction.md#111-which-rules-apply-to-your-api) explains), surface, the rule text, and the page and anchor where it is defined.

An agent working on an OpenAPI or AsyncAPI file should treat `rules.yaml` as the lookup table, not the whole guide. For each rule it needs to reason about, it should follow the page and anchor, so it gets the full intent, examples, and carve-outs rather than a one-line summary. Good practice items and [repository conventions](../part-e/20-conformance-and-validation.md#repository-conventions) are not in `rules.yaml`. Read them on the chapter pages.

## Wiring a BB repository

Add this block to the BB repository's `AGENTS.md` or `CLAUDE.md`:

```markdown
This repository's API specifications must conform to the GovStack Cross-BB API Design Guide in api-design-guide/.

Before writing or reviewing OpenAPI/AsyncAPI content:
- Read api-design-guide/rules.yaml, keep the rules under `rules` whose `kinds` match the
  surfaces this repository exposes (the "Applies to" column of api-design-guide/all-rules.md
  shows them), and treat every rule with `level: MUST` as blocking. Use `profile_rules` only
  if this repository publishes an AsyncAPI document or signs event deliveries.
- Follow the repository conventions in api-design-guide/part-e/20-conformance-and-validation.md.
- Require each canonical spec to pin guide and ruleset version `0.4.0-draft`. Do not substitute a newer version.
- Cite rule IDs (for example 9.2, 11.1) when flagging or fixing violations.

Before declaring spec work done:
- Validate from this repository's root with `node api-design-guide/linter/cli.mjs --repo-root .`
  after the one-time setup in api-design-guide/guides/validating-your-spec.md. Findings name
  the guide rule or repository convention behind them, where there is one. Fix findings in
  the spec. Never edit the ruleset to silence them.
- Consult api-design-guide/guides/spec-editor-checklist.md for the review pass.

Read each applicable rule's Verification details and api-design-guide/linter/coverage.yaml. Perform the stated review or implementation verification for clauses the linter does not establish. A clean validator run does not cover them.
```
