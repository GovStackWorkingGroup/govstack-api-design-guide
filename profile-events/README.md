---
description: "Find the rules for AsyncAPI documents, brokered events, event streams and signed deliveries."
---

# Draft profile: broker events and signed delivery

Use this profile if your Building Block (BB) specification publishes an AsyncAPI document or signs event deliveries.

## When it applies

- **HTTP webhooks and callbacks.** Follow the core rules for [callbacks](../part-d/15-asynchronous-operations.md#158-per-request-callback-url) and [CloudEvents and webhooks](../part-d/16-cloudevents-and-webhooks.md). For unsigned HTTP delivery alone, you can skip this profile.
- **Signed deliveries.** Follow [signed event delivery](16-signed-event-delivery.md), including for signed HTTP webhooks without an AsyncAPI document.
- **Brokered events or event streams.** Follow the [AsyncAPI document](3-asyncapi-document-standards.md) and [channel and message](17-asyncapi-channel-rules.md) rules alongside the applicable core rules. Check [asynchronous errors](11-asynchronous-errors.md) and [deprecation](18-asyncapi-deprecation.md) where relevant.

## Why it is a draft

None of the BB specifications examined in the [practice census](../appendix/current-practice-census.md) published an AsyncAPI document. Event signing is experimental. Expect these rules to change as working groups apply them.

## What the linter does

The linter checks AsyncAPI documents when present. Errors fail a run on the same terms as core rule errors. The linter does not check signed delivery. Each signing rule identifies what to review or test against an implementation.

## How a rule moves into the core

Once a released BB specification uses a rule, the rule becomes a candidate for the core. A guide release records the move.
