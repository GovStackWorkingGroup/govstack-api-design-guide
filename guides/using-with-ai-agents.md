---
description: "How a coding agent uses rules.yaml and the guide's pages, and an instruction block for a BB repository's AGENTS.md."
---

# Using this guide with AI agents

Use the guide's machine-readable index to find rules for a Building Block (BB) API. The instructions below assume a checkout of [the guide](https://github.com/GovStackWorkingGroup/govstack-api-design-guide) in the BB repository under `api-design-guide/`. Follow the [validation setup](validating-your-spec.md) first.

## In the repository

`api-design-guide/rules.yaml` lists core rules under `rules` and [draft profile](../profile-events/README.md) rules under `profile_rules`. Each rule gives the ID, level, [API kinds](../1-introduction.md#111-which-rules-apply-to-your-api), surface, text and source location. The `conventions` list links to the six [repository conventions](../part-e/20-conformance-and-validation.md#repository-conventions). Read the source pages for conditions, exceptions and verification. Good practice remains optional.

## Wiring a BB repository

If the BB specification uses this draft, add the following instructions to the BB repository's `AGENTS.md` or `CLAUDE.md`.

```markdown
Follow the GovStack Cross-BB API Design Guide in api-design-guide/.

Before editing an API:
- For published APIs, apply the transition rules in §1.10 of
  api-design-guide/1-introduction.md before deciding which changes to make.
- Use api-design-guide/rules.yaml to find core rules by API kind.
  Include applicable profile_rules for AsyncAPI or signed deliveries.
  Read each source page for conditions, exceptions and verification.
  Respect the level of each clause and cite rule IDs in findings.
- Follow api-design-guide/part-e/20-conformance-and-validation.md.
  Check canonical files and example contracts for guide and ruleset versions
  pinned to `0.4.0-draft`. Do not silently substitute another version.

Validate from the BB repository root:
- Check the conventions for the existing layout. Run
  `node api-design-guide/linter/cli.mjs --repo-root .` for the api/ layout.
  For a single resources/api.yml and module functionality files, add
  `--layout framework`. Follow api_operation_id links in both directions.
  Do not create duplicate contract or coverage files.
- For a qualifying surface declaring `profile: legacy`, add `--profile legacy`
  to assess the existing contract. The declaration alone does not select this
  profile. It applies to the whole run. In mixed repositories, use the default
  run for surfaces without the declaration.
- If api/index.yaml includes `type: standard`, use `--mode advisory` for review.
  This provisional inventory form cannot pass conformance validation.
- Correct specification errors within the transition rules. Report conflicts
  with the guide. Never change the ruleset to silence findings.

Before reporting results, use api-design-guide/guides/spec-editor-checklist.md
and each applicable rule's verification details. Report commands, profiles,
findings, outstanding manual checks and any implementation evidence still needed.
A passing run alone cannot establish conformance or deployed behaviour.
```
