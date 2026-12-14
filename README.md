---
description: "Design and review API contracts for GovStack Building Block specifications."
---

# GovStack Cross-BB API Design Guide

Use this guide to describe the operations, data and behaviour that clients can rely on in a GovStack Building Block (BB) API.

**Version `0.4.0-draft`.** Unofficial and not yet ratified. For ratified material, see the [official GovStack specifications](https://specs.govstack.global/).

## Start here

1. [Design or revise an API](how-to-use-this-guide.md). Choose the files and follow one requirement through to an operation.
2. [Validate the files](guides/validating-your-spec.md). Choose the checks for your API and interpret the result.
3. [Review the specification](guides/spec-editor-checklist.md). Check what a client can do with the contract before you submit it.

## Find a rule

[Rules at a glance](all-rules.md) lists the rules for reads, writes and events. Go directly to [errors](part-c/11-errors.md), [pagination](part-c/12-pagination-filtering-sorting.md), [authentication](part-d/13-authentication-and-authorisation.md), [safe retries](part-d/14-idempotency.md) or [asynchronous operations](part-d/15-asynchronous-operations.md).

## About this guide

For conformance, follow the [applicable core rules](1-introduction.md#what-this-guide-contains) and [repository conventions](part-e/20-conformance-and-validation.md#repository-conventions). The [draft profile](profile-events/README.md) also applies if you publish an AsyncAPI document or sign event deliveries. For published APIs, follow the [transition rules](1-introduction.md#110-applicability-and-transition).

Good practice is optional. Existing cross-functional requirements still apply. The [CFR appendix](appendix/proposed-for-cfr.md) distinguishes them from proposals.

**Author and maintainer:** Jeremi Joslin.

**Specification identifier:** `govstack-cfr-api`.

The guide is intended to extend the Cross-Functional Requirements specification, `govstack-cfr` ([§1.3](1-introduction.md#13-relationship-to-existing-govstack-documents)).
