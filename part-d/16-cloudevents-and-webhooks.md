---
description: "Rules governing the CloudEvents envelope, event-type and source naming, and subscription management for events delivered over HTTP webhooks."
---

# 16. CloudEvents and webhooks

{% hint style="info" %}
**Intent.** Webhook subscribers can identify an event, its type, and its source across Building Blocks (BBs).

**Applies to:** Event-driven. The rules on this page apply to events delivered over HTTP (webhooks), documented in OpenAPI. Brokered channels and event streams documented in AsyncAPI, and optional message signing, are covered by the draft [events profile](../profile-events/README.md).

**Layer ([§1.8](../1-introduction.md#18-layering-what-this-guide-constrains)).** [§16.2](#162-cloudevents-envelope-required) and [§16.11](#1611-subscription-management-interfaces) constrain the specification.
{% endhint %}

## 16.2 Document HTTP webhooks and use structured CloudEvents JSON <a href="#162-cloudevents-envelope-required" id="162-cloudevents-envelope-required"></a>

<!-- rule-class: M+R -->

Event-driven APIs **MUST** have documentation. The specification **MUST** describe each event pushed over HTTP in a top-level OpenAPI 3.1 `webhooks` entry.

GovStack domain events **MUST** conform to CloudEvents v1.0.2 (CNCF) and the envelope requirements below. HTTP webhooks **MUST** deliver the event in CloudEvents structured content mode with media type `application/cloudevents+json`. They **MUST NOT** use binary content mode.

| Attribute | Requirement |
| --- | --- |
| `specversion` | **MUST** be present, with the CloudEvents wire value `"1.0"` for CloudEvents v1.0.x. |
| `id` | **MUST** be present. Producers that share one `source` **MUST** coordinate their `id` values so that each distinct event has a unique `source` and `id` pair. |
| `source` | **MUST** be a stable, non-empty URI-reference identifying the context in which the event happened. |
| `type` | **MUST** be stable, globally collision-resistant, and include the BB's registered code from [§9.11](../part-c/9-json-conventions-and-naming.md#911-single-registered-bb-code). It identifies the semantic event kind and **MUST NOT** include the major API version. Transport-contract versioning is carried separately ([§5.1](../part-b/5-url-structure-and-versioning.md#51-major-version-in-the-path)). |
| `data` | GovStack-owned domain payload fields **MUST** live under `data`. |

A stable logical authority, tenant, deployment, or environment can identify the context of an event. Producers **MUST NOT** use a temporary runtime instance (such as a replaceable pod replica) or a transport intermediary (such as a delivery queue) as `source` unless the event describes an occurrence in that context itself.

A hostname, IP address, or port alone does not show that a source is unstable. Schema checks can verify that fixed or example `source` values are non-empty URI-references. A reviewer checks whether the identity is stable and identifies the context in which the event occurred.

The envelope **SHOULD** include `time` and `datacontenttype`. The `source` value **SHOULD** be an absolute URI, such as a URN. New GovStack event types **SHOULD** use the reverse-DNS form `global.govstack.{bb-code}.{resource}.{action}`.

**Events without domain data.** The HTTP webhook linter requires `data` even when the event carries no domain fields. The rule above governs where those fields go. For brokered channels and streams, [§17.6](../profile-events/17-asyncapi-channel-rules.md#176-structured-cloudevents-json-payloads) leaves the choice to each AsyncAPI Message Object.

**Example (informative).** This structured CloudEvents JSON event uses the CloudEvents `traceparent` extension attribute.

```json
{
  "specversion": "1.0",
  "id": "5e0c63c2-2b8a-4d3f-9a51-7c6b0d9e8f21",
  "source": "urn:govstack:country:ke:agency:civil-registration:tenant:national:environment:prod",
  "type": "global.govstack.registration.application.approved",
  "time": "2026-07-10T08:30:00Z",
  "datacontenttype": "application/json",
  "traceparent": "00-6f1c3f0e2a9b4c8d7e6f5a4b3c2d1e0f-5b1e4d7ca8f01e2d-01",
  "data": {
    "applicationId": "3f6c0e63-9f7e-4d51-a3ce-58b2c7d0f3a1",
    "approvedAt": "2026-07-10T08:29:58Z"
  }
}
```

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter checks OpenAPI `webhooks` for `application/cloudevents+json` and flags `application/json`. It checks that request schemas require `specversion` (fixed at `1.0`), `id`, `source`, `type` and `data`. It warns about missing `time` or `datacontenttype` and about using `callbacks` for event push. For `type` values in `const` or `enum` it warns about departures from `global.govstack.{bb-code}.{resource}.{action}` and flags version segments such as `v1`. In OpenAPI webhooks and AsyncAPI it checks fixed and example `source` values for non-empty URI references with valid percent escapes. A reviewer checks event documentation, the registered BB code and the stability and uniqueness of `type` and `source`. Implementation evidence establishes whether `source` and `id` together identify each distinct event.
<!-- verification:end -->

## 16.11 Expose interfaces to manage subscriptions <a href="#1611-subscription-management-interfaces" id="1611-subscription-management-interfaces"></a>

<!-- rule-class: M+R -->

A BB that manages subscriptions through its public API **MUST** expose documented interfaces to create, list, and delete subscriptions.

If a subscription uses message signing, the BB **MUST** also expose or document how to rotate or redistribute the verification material for the selected [signing profile](../profile-events/16-signed-event-delivery.md).

HTTP subscription management uses OpenAPI endpoints. For brokered channels and event streams, a BB that chooses message-based subscription management **MAY** use commands documented in AsyncAPI under the [events profile](../profile-events/README.md).

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter checks OpenAPI `subscriptions` paths for collection `POST` and `GET` operations and an item `DELETE`. It warns if any are missing. It cannot detect a missing subscription API. A reviewer checks applicability, AsyncAPI subscription management and how signed subscriptions handle key rotation or redistribution.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

This advice is optional. Where the linter checks it, it reports at most a warning.

### Document the delivery-failure contract <a href="#document-the-delivery-failure-contract" id="document-the-delivery-failure-contract"></a>

For each subscription, document what happens when an HTTP webhook delivery fails. A reference specification can explain whether the service retries delivery, whether it stores failed deliveries, and how the subscriber identifies or recovers them.

Send events that fail after the final delivery attempt to a dead-letter queue or equivalent failure store that the subscription owner can access. Subscribers can then recover missed events. Leave retry counts, backoff intervals, and failure-store retention periods to implementation profiles.
