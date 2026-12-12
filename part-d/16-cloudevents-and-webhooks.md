---
description: "Rules governing the CloudEvents envelope, event-type and source naming, and subscription management for events delivered over HTTP webhooks."
---

# 16. CloudEvents and webhooks

{% hint style="info" %}
**Intent.** A small event contract across BBs. The shared baseline is the CloudEvents envelope and the type and source convention for events pushed over HTTP. Delivery-failure behaviour is documented where the surface needs it.

**Applies to:** Event-driven. The rules on this page apply to events delivered over HTTP (webhooks), documented in OpenAPI. Brokered channels and event streams documented in AsyncAPI, and optional message signing, are covered by the draft [events profile](../profile-events/README.md).

**Layer ([§1.8](../1-introduction.md#18-layering-what-this-guide-constrains)).** [§16.2](#162-cloudevents-envelope-required) and [§16.11](#1611-subscription-management-interfaces) constrain the specification.
{% endhint %}

## 16.2 CloudEvents envelope required <a href="#162-cloudevents-envelope-required" id="162-cloudevents-envelope-required"></a>

<!-- rule-class: M+R -->

Event-driven APIs **MUST** be documented. An event pushed over HTTP **MUST** be documented as an OpenAPI 3.1 top-level `webhooks` entry. GovStack domain events **MUST** conform to the CloudEvents v1.0.2 specification (CNCF), with the envelope requirements below. On the HTTP webhooks surface the event **MUST** be delivered in CloudEvents structured content mode with media type `application/cloudevents+json`. Binary content mode **MUST NOT** be used.

| Attribute | Requirement |
| --- | --- |
| `specversion` | **MUST** be present, with the CloudEvents wire value `"1.0"` for CloudEvents v1.0.x. |
| `id` | **MUST** be present. Producers that share one `source` **MUST** coordinate their `id` values so that each distinct event has a unique `source` and `id` pair. |
| `source` | **MUST** be a stable, non-empty URI-reference identifying the context in which the event happened. |
| `type` | **MUST** be stable, globally collision-resistant, and include the BB's registered code from [§9.11](../part-c/9-json-conventions-and-naming.md#911-single-registered-bb-code). It identifies the semantic event kind and **MUST NOT** include the major API version. Transport-contract versioning is carried separately ([§5.1](../part-b/5-url-structure-and-versioning.md#51-major-version-in-the-path)). |
| `data` | GovStack-owned domain payload fields **MUST** live under `data`. |

A stable logical authority, tenant, deployment, or environment is a valid `source` context. An ephemeral runtime instance or transport intermediary, such as a replaceable pod replica or delivery queue, **MUST NOT** be used as `source` unless it is itself the context whose occurrence the event describes. A hostname, IP address, or port is not by itself evidence that a source is unstable.

`time` and `datacontenttype` **SHOULD** be included. `source` **SHOULD** be an absolute URI, including a URN. New GovStack event types **SHOULD** use the reverse-DNS shape `global.govstack.{bb-code}.{resource}.{action}`. Schema checks can validate pinned or example `source` values as non-empty URI-references, but whether an identity is stable and denotes the occurrence context requires human review.

The events profile applies the same envelope to brokered channels and event streams ([§17.6](../profile-events/17-asyncapi-channel-rules.md#176-structured-cloudevents-json-payloads)).

**Example (informative).** A structured CloudEvents JSON event with a GovStack trace extension attribute:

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
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter checks that each `webhooks` request schema requires `specversion` (const `1.0`), `id`, `source`, `type` and `data`, warns when `time` or `datacontenttype` is missing, and requires `application/cloudevents+json` without `application/json`. It warns when an OpenAPI operation uses `callbacks` for event push instead of top-level `webhooks`. For pinned event `type` values (`const` or `enum`) it warns when one does not follow `global.govstack.{bb-code}.{resource}.{action}` and flags a version segment such as `v1`. It warns when a pinned or example `source` value is empty or not shaped like a URI-reference with valid percent escapes, in OpenAPI webhooks and AsyncAPI. A reviewer checks that events are documented at all, the registered BB code, the stability and uniqueness of `type` and `source`, and `source` plus `id` uniqueness.
<!-- verification:end -->

## 16.11 Subscription management interfaces <a href="#1611-subscription-management-interfaces" id="1611-subscription-management-interfaces"></a>

<!-- rule-class: M+R -->

When a BB manages subscriptions as part of its public API, it **MUST** expose documented interfaces to create, list, and delete a subscription. If the subscription adopts message signing, it **MUST** also expose or document how to rotate or redistribute the verification material used by the selected [signing profile](../profile-events/16-signed-event-delivery.md).

HTTP subscription management uses OpenAPI endpoints. Subscription management for brokered channels and event streams **MAY** use message-based commands documented in AsyncAPI under the [events profile](../profile-events/README.md), if that is the BB's chosen control plane.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter warns when an OpenAPI document has `subscriptions` paths but lacks a collection `POST`, a collection `GET` or an item `DELETE`. A reviewer checks whether the BB should expose subscriptions, AsyncAPI control planes and signing-key rotation.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

The points below are advice, not rules. They carry no conformance weight. Where the linter has a check for one of them, it reports at most a warning.

### Document the delivery-failure contract <a href="#document-the-delivery-failure-contract" id="document-the-delivery-failure-contract"></a>

Document what happens when an HTTP webhook delivery fails, per subscription. A reference specification can define the portable part of that contract: whether redelivery is attempted, whether failed deliveries are stored, and how a subscriber identifies or recovers failed deliveries. Leave concrete retry counts, backoff intervals and failure-store retention values to implementation profiles. Send deliveries that finally fail to a dead-letter queue or an equivalent failure store that the subscription owner can reach, so subscribers can recover events they missed.
