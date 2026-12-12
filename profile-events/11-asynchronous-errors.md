---
description: "Draft profile for broker events: the transport-neutral error shape for asynchronous command rejections and processing failures."
---

# 11. Asynchronous errors

{% hint style="info" %}
**Intent.** A BB that rejects or fails a command it received over a broker reports the error in one shared shape that does not pretend to be an HTTP response.

**Applies to:** AsyncAPI surface. This page is part of the [draft profile for broker events and signed delivery](README.md) and is outside the core rules. HTTP errors use the RFC 9457 problem model in [§11](../part-c/11-errors.md).
{% endhint %}

## 11.6 Transport-neutral asynchronous errors <a href="#116-transport-neutral-asynchronous-errors" id="116-transport-neutral-asynchronous-errors"></a>

<!-- rule-class: M+R -->

An asynchronous command rejection or processing failure **MUST** use the shared `GovStackAsyncError` schema from `govstack-asyncapi-common.yaml`. When this object is the whole message payload, the message **MUST** use `contentType: application/json`. This transport-neutral schema remains separate from the HTTP Problem model and **MUST** contain `type` (a stable absolute problem-type URI), `title`, `code`, `traceId`, and `timestamp`. When carried as a structured CloudEvent, this object **MUST** be the event `data` and the message **MUST** use `contentType: application/cloudevents+json` under [§17.6](17-asyncapi-channel-rules.md#176-structured-cloudevents-json-payloads). It **MUST NOT** contain RFC 9457 `status` merely to simulate an HTTP response; a protocol-specific rejection code **MUST** be declared in the applicable binding or as a separately named field whose semantics the BB defines.

For a wrapped error, `datacontenttype: application/json` describes the inner `data` object; message `contentType` describes the outer CloudEvent. The two describe different layers.

It **MAY** contain `detail` and `errors`. Each asynchronous field error contains `pointer`, `code`, and `message` as defined by the shared `AsyncFieldError` schema.

<!-- verification:start -->
**Verification:** Additional context required for verification. Semantic review is also required.

The linter does not check this rule. Resolving the shared `GovStackAsyncError` schema and the transport-specific rejection binding needs the common AsyncAPI artifact, so a reviewer checks them.
<!-- verification:end -->
