---
description: "Rules for trace context, custom header naming, and keeping personal data out of URLs and headers, with good practice for rate-limit headers."
---

# 8. Headers

{% hint style="info" %}
**Intent.** Reuse standard headers and give custom headers consistent names. Keep business data out of custom headers and essential data out of URLs.

**Applies to:** OpenAPI surface only (HTTP/REST). The [§8.6](#86-no-personal-data-in-addressable-locations) principle (no personal data in addressable locations) is universal. Its AsyncAPI restatement for channel names, topics, routing keys, and message headers is in the draft event profile, [§17](../profile-events/17-asyncapi-channel-rules.md).

**Layer ([§1.8](../1-introduction.md#18-layering-what-this-guide-constrains)).** [§8.4](#84-w3c-trace-context-correlation) covers the `traceparent` request header and the `traceId` member of an HTTP Problem in the specification. A running implementation propagates trace context on downstream calls, as covered by `govstack-cfr-architecture#req-13`.
{% endhint %}

## 8.4 Use W3C Trace Context across services <a href="#84-w3c-trace-context-correlation" id="84-w3c-trace-context-correlation"></a>

<!-- rule-class: M+R -->

Every cross-service HTTP operation **MUST** declare the W3C Trace Context `traceparent` request header. If a conforming implementation receives a valid trace context, it **MUST** propagate that context on downstream calls. If the context is missing or invalid, the implementation **MUST** create a valid new one. `tracestate` **MUST NOT** contain personal data.

The RFC 9457 `traceId` extension in [§11.2](../part-c/11-errors.md#112-stable-http-problem-type-uri) **MUST** match the 32-hex-digit trace-id component of the request's effective `traceparent`. The only exception is a replay of a stored Problem from an earlier request with the same idempotency key. The replay keeps the original body unchanged, including the original failure's `traceId` (see [the CFR proposal](../appendix/proposed-for-cfr.md#replay-returns-original-response)).

A separate business or support correlation identifier **MUST NOT** replace Trace Context.

The operation **MAY** also declare `tracestate`. The specification **MAY** define a separate business or support correlation identifier.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter checks for a `traceparent` header parameter on operations with non-empty security requirements. A reviewer identifies cross-service calls, including unsecured ones, and checks the header declarations. Implementation tests check propagation of valid trace context and creation of a new context for missing or invalid input. They check that `tracestate` contains no personal data and that `traceId` matches the effective trace. A replayed, unchanged Problem retains the original failure's `traceId`.
<!-- verification:end -->

## 8.5 Do not introduce X- headers <a href="#85-no-new-x--prefixed-headers" id="85-no-new-x--prefixed-headers"></a>

<!-- rule-class: M -->

New custom headers introduced by this guide or by Building Blocks **MUST NOT** use the `X-` prefix (RFC 6648). A new API surface or major version **MUST NOT** introduce an existing private `X-` header.

A custom header shared across Building Blocks **SHOULD** use the `GovStack-` prefix, as in `GovStack-Client`. This applies whether the guide, a shared GovStack component or an interoperability mediator defines the header.

A custom header local to one Building Block **SHOULD** have a plain descriptive name without a vendor prefix. A header name **SHOULD NOT** include a Building Block code or a version number.

Custom request headers **SHOULD NOT** carry business identifiers, callback URLs or personal data. Business identifiers include record identifiers, case numbers and tenant or organisation identifiers. Choose the path ([§5](5-url-structure-and-versioning.md)), the request body or claims in the presented token according to the data involved. [§8.6](#86-no-personal-data-in-addressable-locations) restricts personal data in URLs and header values. [§15.8](../part-d/15-asynchronous-operations.md#158-per-request-callback-url) governs per-request callback URLs.

Headers carry information for transport and common functions such as tracing, idempotency, conditional requests, rate limits and content negotiation.

Existing private `X-` headers **MAY** remain only on an unchanged legacy major version.

An interoperability mediator's contract defines any header the mediator requires. For example, the Information Mediator Building Block defines its client-identification header. A Building Block Specification references that definition without redefining the header.

This rule applies to HTTP headers. For specification metadata keys such as `x-govstack-pii`, see [§9 good practice](../part-c/9-json-conventions-and-naming.md#govstack-extension-prefix).

<!-- verification:start -->
**Verification:** Partial linter check.

The linter flags `X-` header parameters and response headers under `paths`, `components.parameters` and `components.responses`. It skips webhooks, callbacks and `components.headers`. The optional strict profile also flags likely tenant, organisation, customer or national identifiers and callback URLs in header names. A reviewer checks legacy exceptions, the `GovStack-` prefix for shared headers, plain names for local headers and any BB codes or versions in names.
<!-- verification:end -->

## 8.6 Keep personal data out of URLs and header values <a href="#86-no-personal-data-in-addressable-locations" id="86-no-personal-data-in-addressable-locations"></a>

<!-- rule-class: R -->

Personal data **MUST NOT** appear in path segments, query parameters or header values. The only exception is a purpose-specific signed assertion in a header, such as an OIDC ID token. URLs that refer to citizen records **MUST** use identifiers that meet [§10.1](../part-c/10-data-types-and-formats.md#101-opaque-server-generated-identifiers).

Personal data includes national identifiers, phone numbers, email addresses, names, dates of birth and exact addresses. The allowance in §10.1 for stable identifiers owned by the source does not permit personal identifiers in URLs.

<!-- verification:start -->
**Verification:** Heuristic check (strict profile).

The linter flags path, query and header parameter names that suggest personal data, such as `email`, `phone` or `nationalId`. A reviewer checks other names and the exception for purpose-specific signed assertions. Implementation tests check actual path segments, query parameters and header values for personal data.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

This advice is optional. Where the linter checks it, it reports at most a warning.

### Rate-limit headers <a href="#rate-limit-headers" id="rate-limit-headers"></a>

When a BB rate-limits an endpoint itself, document the quota scope. When an API gateway or interoperability mediator owns rate limiting, say so in the BB specification instead of claiming to emit headers the BB does not control. Declare `Retry-After` on every `429` response, and tell clients to treat it as authoritative when a `RateLimit` header is also present. A BB that rate-limits itself can also declare the advisory `RateLimit` response header, using the Structured Field syntax pinned from `draft-ietf-httpapi-ratelimit-headers-11`, and advertise quota-policy details with `RateLimit-Policy`. The server can omit `RateLimit` and `RateLimit-Policy` on individual responses, as the draft allows. Do not describe the legacy `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` fields as conforming to that draft.
