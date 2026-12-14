---
description: "Draft profile for broker events: the transport-neutral error shape for asynchronous command rejections and processing failures."
---

# 11. Asynchronous errors

{% hint style="info" %}
**Intent.** When a BB rejects a command received through a broker or fails to process it, the BB reports the error in a shared format independent of HTTP.

**Applies to:** AsyncAPI surface. This page is part of the [draft profile for broker events and signed delivery](README.md) and is outside the core rules. HTTP errors use the RFC 9457 problem model in [§11](../part-c/11-errors.md).
{% endhint %}

## 11.6 Use GovStackAsyncError for asynchronous command errors <a href="#116-transport-neutral-asynchronous-errors" id="116-transport-neutral-asynchronous-errors"></a>

<!-- rule-class: M+R -->

An asynchronous command rejection or processing failure **MUST** use the shared `GovStackAsyncError` schema from `govstack-asyncapi-common.yaml`. If the error object is the entire payload, the message **MUST** use `contentType: application/json`. The schema is independent of the HTTP Problem model. The error object **MUST** contain `type` (a stable absolute problem-type URI), `title`, `code`, `traceId`, and `timestamp`. In a structured CloudEvent, the error object **MUST** be the event `data` and the message **MUST** use `contentType: application/cloudevents+json` under [§17.6](17-asyncapi-channel-rules.md#176-structured-cloudevents-json-payloads). The error object **MUST NOT** contain RFC 9457 `status` merely to simulate an HTTP response. The BB **MUST** declare any protocol-specific rejection code in the applicable binding or in a separately named field whose meaning the BB defines.

For a wrapped error, `datacontenttype: application/json` describes the inner `data` object. The message `contentType` describes the outer CloudEvent.

The error object **MAY** contain `detail` and `errors`. Each asynchronous field error contains `pointer`, `code`, and `message` as defined by the shared `AsyncFieldError` schema.

<!-- verification:start -->
**Verification:** Semantic review with additional evidence.

The linter does not check this rule. Resolving the shared `GovStackAsyncError` schema and the transport-specific rejection binding needs the common AsyncAPI artifact, so a reviewer checks them.
<!-- verification:end -->
