---
description: "Design and review API contracts for GovStack Building Block specifications."
---

# GovStack Cross-BB API Design Guide

This guide helps the authors of a GovStack Building Block (BB) specification design its API contract: the operations, data, errors, and client-visible behaviour that the specification repository defines.

**Version `0.4.0-draft`.** Unofficial and not yet ratified. For ratified material, see the [official GovStack specifications](https://specs.govstack.global/).

## Start here

1. **Design or revise an API.** [How to use this guide](how-to-use-this-guide.md) takes you from the specification's requirements to the contract files and the rules that apply.
2. **Validate the files.** [Validating your spec](guides/validating-your-spec.md) gives the setup, the commands, and what a passing run does not prove.
3. **Check before you submit.** The [spec editor checklist](guides/spec-editor-checklist.md) lists every core rule and repository convention as a tick box.

In short: consistent API contracts reduce the differences integrators must handle across BBs. For your specification:

- **You must satisfy** the core rules where their conditions hold, the [repository conventions](part-e/20-conformance-and-validation.md#repository-conventions), and the [draft profile](profile-events/README.md) only if you publish an AsyncAPI document or sign event deliveries. The [Introduction](1-introduction.md#what-this-guide-contains) explains each kind of content.
- **You can treat as optional** the good practice sections (advice, which never fails a check) and the [run-time statements proposed for the CFR](appendix/proposed-for-cfr.md).
- **To check**, follow [Validating your spec](guides/validating-your-spec.md), then read the Verification details of each rule that applies to see what a reviewer still checks.

## Find a rule

- [Rules at a glance](all-rules.md): look up a rule by number, title, or requirement level, and see whether it applies to HTTP reads, HTTP mutations, or events.
- Common topics: [errors](part-c/11-errors.md), [pagination](part-c/12-pagination-filtering-sorting.md), [authentication](part-d/13-authentication-and-authorisation.md), [safe retries](part-d/14-idempotency.md), and [asynchronous operations](part-d/15-asynchronous-operations.md).

## About this guide

**Author and maintainer:** Jeremi Joslin.

**Specification identifier:** `govstack-cfr-api`.

The guide is intended to extend the Cross-Functional Requirements specification, `govstack-cfr` ([§1.3](1-introduction.md#13-relationship-to-existing-govstack-documents)).
