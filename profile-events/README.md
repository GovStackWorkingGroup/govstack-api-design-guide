---
description: "Draft profile for broker events and signed delivery: rules outside the core that apply only to a BB that publishes an AsyncAPI document or signs event deliveries, and that are expected to change."
---

# Draft profile: broker events and signed delivery

This profile holds the rules that are outside the core of the guide but apply to two optional event surfaces: events documented in AsyncAPI (brokered channels and event streams) and message-level signing of event deliveries.

| Page | Rules |
| --- | --- |
| [3. AsyncAPI document standards](3-asyncapi-document-standards.md) | 3.1 to 3.9 |
| [11. Asynchronous errors](11-asynchronous-errors.md) | 11.6 |
| [16. Signed event delivery](16-signed-event-delivery.md) | 16.5 to 16.9 |
| [17. AsyncAPI channel documentation rules](17-asyncapi-channel-rules.md) | 17.1 to 17.20 |
| [18. AsyncAPI deprecation](18-asyncapi-deprecation.md) | 18.7 |

Rule numbers follow the guide's chapter numbering, so they are not consecutive.

## When it applies

The profile applies only to a BB that publishes an AsyncAPI document or signs event deliveries. A BB that signs HTTP webhook deliveries follows the [signed event delivery](16-signed-event-delivery.md) rules even if it publishes no AsyncAPI document. Events delivered over HTTP (webhooks, callbacks and CloudEvents) are otherwise part of the core: see [§16 CloudEvents and webhooks](../part-d/16-cloudevents-and-webhooks.md).

## Why it is a draft

No building block specification reviewed for this guide publishes an AsyncAPI document, and the guide treats event signing as experimental. These rules have not been tested against practice, so expect them to change.

## What the linter does

The linter applies the profile's checks to any AsyncAPI document it finds. Their errors fail a run in the same way as errors on core rules. A BB without an AsyncAPI document gets no findings from them. The linter does not check the signed event delivery rules: their Verification details say what a reviewer or an implementation test checks.

## How a rule moves into the core

A rule becomes a candidate for the core once a building block uses it in a released specification. The move happens in a guide release.
