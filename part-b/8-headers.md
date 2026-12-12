---
description: "Rules for trace context, custom header naming, and keeping personal data out of URLs and headers, with good practice for rate-limit headers."
---

# 8. Headers

{% hint style="info" %}
**Intent.** Standard headers are reused. Custom headers follow one naming rule and carry no business data. No essential data lives in the URL.

**Applies to:** OpenAPI surface only (HTTP/REST). The [§8.6](#86-no-personal-data-in-addressable-locations) principle (no personal data in addressable locations) is universal. Its AsyncAPI restatement for channel names, topics, routing keys, and message headers is in the draft event profile, [§17](../profile-events/17-asyncapi-channel-rules.md).

**Layer ([§1.8](../1-introduction.md#18-layering-what-this-guide-constrains)).** [§8.4](#84-w3c-trace-context-correlation) constrains what the specification declares: the `traceparent` request header and the `traceId` member of an HTTP Problem. Propagating the trace context on downstream calls is behaviour of a running implementation, and `govstack-cfr-architecture#req-13` covers it.
{% endhint %}

## 8.4 W3C Trace Context correlation <a href="#84-w3c-trace-context-correlation" id="84-w3c-trace-context-correlation"></a>

<!-- rule-class: M+R -->

Every cross-service HTTP operation **MUST** declare the W3C Trace Context `traceparent` request header. A conforming implementation **MUST** propagate a valid received trace context on downstream calls and **MUST** create a valid new context when none is present or the received value is invalid. `tracestate` **MUST NOT** contain personal data. The RFC 9457 `traceId` extension in [§11.2](../part-c/11-errors.md#112-stable-http-problem-type-uri) **MUST** equal the 32-hex-digit trace-id component of the request's effective `traceparent`, except when replaying the stored Problem of an earlier request with the same idempotency key (see [the CFR proposal](../appendix/proposed-for-cfr.md#replay-returns-original-response)): that unchanged body retains the original failure's `traceId`. A separate business or support correlation identifier **MUST NOT** replace Trace Context.

The operation **MAY** also declare `tracestate`. A separate business or support correlation identifier **MAY** be defined.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter flags operations with security requirements that declare no `traceparent` header parameter, using security as a stand-in for cross-service calls. A reviewer or runtime test checks propagation, `traceId` matching, `tracestate` content and unsecured cross-service operations.
<!-- verification:end -->

## 8.5 No new X- prefixed headers <a href="#85-no-new-x--prefixed-headers" id="85-no-new-x--prefixed-headers"></a>

<!-- rule-class: M -->

New custom headers introduced by the guide or by BBs **MUST NOT** use the `X-` prefix, per RFC 6648. Existing private `X-` headers **MUST NOT** be introduced on a new surface or new major version.

A custom header defined for use across BBs, whether by the guide, by a shared GovStack component, or by an interoperability mediator, **SHOULD** carry the `GovStack-` prefix, for example `GovStack-Client`. A custom header local to one BB **SHOULD** use a plain descriptive name without a vendor prefix. A header name **SHOULD NOT** embed a BB code or a version number. Business identifiers (record identifiers, case numbers, tenant or organisation identifiers), callback URLs, and personal data **SHOULD NOT** be carried in custom request headers. They belong in the path ([§5](5-url-structure-and-versioning.md)), the request body, or claims of the presented token. Headers carry transport and cross-cutting concerns such as tracing, idempotency, conditional requests, rate limits, and content negotiation. [§8.6](#86-no-personal-data-in-addressable-locations) separately forbids personal data in header values, and [§15.8](../part-d/15-asynchronous-operations.md#158-per-request-callback-url) governs per-request callback URLs.

Existing private `X-` headers **MAY** remain only on an unchanged legacy major version.

A header required by an interoperability mediator, for example the client-identification header defined by the Information Mediator BB, is defined by that mediator's contract. A BB specification references it and does not redefine it.

This rule concerns HTTP header names. Specification metadata keys such as `x-govstack-pii` are not headers. Advice on naming them is in [§9 good practice](../part-c/9-json-conventions-and-naming.md#govstack-extension-prefix).

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification.

The linter flags header parameters and response headers under `paths`, `components.parameters` and `components.responses` whose names start with `X-`; webhooks, callbacks and `components.headers` are not scanned. The optional strict profile also flags header names that look like tenant, organisation, customer, callback or national-identifier headers. The linter cannot tell a new header from an existing legacy one, so a reviewer decides whether the legacy exception applies, and checks the `GovStack-` prefix on cross-BB headers, plain names for local headers, and BB codes or versions in names.
<!-- verification:end -->

## 8.6 No personal data in addressable locations <a href="#86-no-personal-data-in-addressable-locations" id="86-no-personal-data-in-addressable-locations"></a>

<!-- rule-class: R -->

Personal data (national identifier, phone, email, name, date of birth, exact address) **MUST NOT** appear in path segments, query parameters, or header values other than purpose-specific signed assertions (e.g., an OIDC ID token). Citizen-record references in URLs **MUST** use identifiers satisfying [§10.1](../part-c/10-data-types-and-formats.md#101-opaque-server-generated-identifiers), including its allowance for stable source-owned IDs; that allowance does not permit personal identifiers in URLs.

<!-- verification:start -->
**Verification:** Heuristic check in the optional strict profile.

The linter flags path, query and header parameter names that look like personal data, such as `email`, `phone` or `nationalId`. It cannot see values or other names, so a reviewer checks that no personal data appears in addressable locations.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

The points below are advice, not rules. They carry no conformance weight. Where the linter has a check for one of them, it reports at most a warning.

### Rate-limit headers <a href="#rate-limit-headers" id="rate-limit-headers"></a>

When a BB rate-limits an endpoint itself, document the quota scope. When an API gateway or interoperability mediator owns rate limiting, say so in the BB specification instead of claiming to emit headers the BB does not control. Declare `Retry-After` on every `429` response, and tell clients to treat it as authoritative when a `RateLimit` header is also present. A BB that rate-limits itself can also declare the advisory `RateLimit` response header, using the Structured Field syntax pinned from `draft-ietf-httpapi-ratelimit-headers-11`, and advertise quota-policy details with `RateLimit-Policy`. The server can omit `RateLimit` and `RateLimit-Policy` on individual responses, as the draft allows. Do not describe the legacy `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` fields as conforming to that draft.
