---
description: "Run-time behaviour of a running product that the API design guide does not constrain, proposed for the GovStack cross-functional requirements."
---

# Appendix. Proposed for the CFR

Each statement below constrains what a running product does. This guide constrains specifications, so these statements are not rules of the guide. They are set aside for the GovStack cross-functional requirements (CFR), which own product behaviour. A specification cannot show most of that behaviour, and the specification linter gives advice at most (on [No-store on error responses](#no-store-on-error-responses) and [UTF-8 text encoding](#utf-8-text-encoding)).

The table gives each statement's status in the CFR as read on 2026-12-11, at the `development` branch of `GovStackWorkingGroup/cfr-architecture`. Four of the statements restate, in whole or in part, a requirement the CFR already has. Section numbers inside the quoted statements may not match the guide's current rules.

| Statement | CFR status |
| --- | --- |
| [PUT replaces the entire resource](#put-replaces-the-entire-resource) | Idempotency is in `govstack-cfr-architecture#req-5`. Full replacement is HTTP semantics (RFC 9110). |
| [No-store on error responses](#no-store-on-error-responses) | Not in the CFR. |
| [UTF-8 text encoding](#utf-8-text-encoding) | Covered by `govstack-cfr-data#req-1`. |
| [Stable HTTP problem fields across languages](#stable-http-problem-fields-across-languages) | Not in the CFR. |
| [Protected transport](#protected-transport) | HTTPS and TLS 1.3 are in `govstack-cfr-security#req-1`. Other transports are raised in [cfr-architecture issue 8](https://github.com/GovStackWorkingGroup/cfr-architecture/issues/8). |
| [Opaque client-generated keys](#opaque-client-generated-keys) | Rejection of invalid input is in `govstack-cfr-data#req-5`. The key syntax is in [§14.1](../part-d/14-idempotency.md#141-idempotency-key-on-non-idempotent-posts). |
| [Replay returns original response](#replay-returns-original-response) | Not in the CFR. |
| [Key reuse and fingerprint mismatch](#key-reuse-and-fingerprint-mismatch) | Not in the CFR. |
| [Honour the request language](#honour-the-request-language) | Not in the CFR. `govstack-cfr-quality#req-8` is conditioned on a user-facing interface and does not mention APIs. |
| [Never translate stable content](#never-translate-stable-content) | Not in the CFR. |

## PUT replaces the entire resource <a href="#put-replaces-the-entire-resource" id="put-replaces-the-entire-resource"></a>

> `PUT` **MUST** replace the entire resource and **MUST** be idempotent.

## No-store on error responses <a href="#no-store-on-error-responses" id="no-store-on-error-responses"></a>

> Error responses (`application/problem+json`) and Operation-status responses (§15) **SHOULD** declare `Cache-Control: no-store`, so a shared cache cannot replay a transient failure or stale operation state. Broader caching behaviour is operational and out of scope (§1.2).

## UTF-8 text encoding <a href="#utf-8-text-encoding" id="utf-8-text-encoding"></a>

> Text in API payloads **MUST** be UTF-8. A media type declared anywhere in the specification **MUST NOT** carry a `charset` parameter naming any other encoding. This is inherited from `govstack-cfr-data#req-1` and cannot be relaxed by a BB specification.

> `charset=utf-8` **MAY** be stated explicitly, though it is redundant on JSON media types, whose encoding RFC 8259 already fixes at UTF-8.

## Stable HTTP problem fields across languages <a href="#stable-http-problem-fields-across-languages" id="stable-http-problem-fields-across-languages"></a>

> The `type` URI, `status`, `traceId`, `instance`, and field-error `pointer` **MUST NOT** be translated.

> HTTP Problem `title`, `detail`, and field-error `message` **MAY** be localised.

## Protected transport <a href="#protected-transport" id="protected-transport"></a>

> Every externally reachable OpenAPI server URL and HTTP webhook callback URL **MUST** use `https`. Every AsyncAPI server **MUST** declare a TLS-protected transport or a protocol security binding that provides equivalent confidentiality, integrity, and server authentication. Cleartext transport **MUST NOT** carry credentials, personal data, or GovStack domain events. Negotiated TLS **MUST** be version 1.3 or higher, inherited from `govstack-cfr-security#req-1` and not relaxable by a BB specification. Remaining TLS deployment configuration **MUST** follow RFC 9325 or its successor; concrete certificate trust and cipher configuration are out of scope (§1.2).

## Opaque client-generated keys <a href="#opaque-client-generated-keys" id="opaque-client-generated-keys"></a>

> The key **MUST** be an opaque, client-generated, high-entropy value. On the wire it **MUST** use the Structured Field String syntax pinned from draft revision 07, including the required quotation marks. The specification **MUST** document the accepted syntax and maximum length, and the server **MUST** reject a malformed, missing-required, or oversized key with `400 Bad Request` before processing the operation.

> It **SHOULD** be a UUID.

## Replay returns original response <a href="#replay-returns-original-response" id="replay-returns-original-response"></a>

> A completed repeated request with the same lookup scope, key, and fingerprint within the documented window **MUST** return the original operation result: the same status, body, and result-defining representation headers such as `Content-Type` and `Location`. Per-attempt, temporal, security, tracing, rate-limit, retry, and hop-by-hop headers **MUST** be regenerated or omitted rather than replayed; this includes `Date`, `traceparent`, `tracestate`, `RateLimit`, `Retry-After`, and `Set-Cookie`.

> A stored HTTP Problem retains the original failure's `traceId`, as allowed by §8.4. A newly generated rejection of the retry itself uses the current request's trace.

## Key reuse and fingerprint mismatch <a href="#key-reuse-and-fingerprint-mismatch" id="key-reuse-and-fingerprint-mismatch"></a>

> The server's idempotency lookup scope **MUST** include the effective HTTP method, canonical target URI, key, and, for authenticated operations, the authenticated client and tenant or equivalent authorization partition. The request fingerprint **MUST** include the method, canonical target URI, request content type, canonicalised body, and every documented header that changes operation semantics. Reusing a key in the same lookup scope with a different fingerprint **MUST** return `422 Unprocessable Content`; a matching retry received while the original remains in flight **MUST** return `409 Conflict`. These are GovStack **MUST** requirements.

> Draft revision 07, however, expresses the status-code choices as **SHOULD**.

## Honour the request language <a href="#honour-the-request-language" id="honour-the-request-language"></a>

> Localisable content (error `title`/`detail`, enum display labels, free-text status messages) **MUST** respect the request language header appropriate to the surface: `Accept-Language` for HTTP, `acceptLanguage` for AsyncAPI messages.

> A deployment offering one language satisfies this rule by declaring that supported language as its default under §19.3 and identifying it in responses under §19.4. A request for an unsupported language uses that declared fallback; it does not require translation into a language the deployment does not offer.

## Never translate stable content <a href="#never-translate-stable-content" id="never-translate-stable-content"></a>

> Stable content (HTTP Problem `type`, transport-neutral asynchronous error `code`, enum values, identifiers, timestamps, currency codes) **MUST NOT** be translated.
