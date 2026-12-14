---
description: "Existing GovStack cross-functional requirements, proposed changes, and their relationship to the API guide."
---

# Appendix. Existing CFR requirements and proposals

The quotations below propose wording for the GovStack cross-functional requirements (CFR). Some repeat existing requirements or add detail to them. Existing CFR requirements apply independently at their own levels. The quotations add no obligations to this guide, even where they say **MUST** or refer to GovStack requirements.

For example, [§14.1](../part-d/14-idempotency.md#141-idempotency-key-on-non-idempotent-posts) recommends returning the original result for a matching retry within the documented window. The proposal would make that behaviour mandatory and specify which headers to return.

The table compares the proposals with the [CFR development branch](https://github.com/GovStackWorkingGroup/cfr-architecture/tree/development/spec/6-cross-functional-requirements) as reviewed on 11 December 2026. Section numbers in the quotations may differ from the current guide. See also the [guide and CFR cross-references](#guide-and-cfr-cross-references).

| Statement | CFR status |
| --- | --- |
| [PUT replaces the entire resource](#put-replaces-the-entire-resource) | `govstack-cfr-architecture#req-5` recommends idempotency. RFC 9110 defines replacement semantics. |
| [No-store on error responses](#no-store-on-error-responses) | Proposed addition. |
| [UTF-8 text encoding](#utf-8-text-encoding) | `govstack-cfr-data#req-1` requires UTF-8. The proposal spells out how to declare `charset`. |
| [Stable HTTP problem fields across languages](#stable-http-problem-fields-across-languages) | Proposed addition. |
| [Every field error in one response](#every-field-error-in-one-response) | `govstack-cfr-data#req-5` recommends identifying the failed field and explaining why it failed. Returning every field error together is proposed. |
| [Protected transport](#protected-transport) | `govstack-cfr-security#req-1` requires HTTPS with TLS 1.3 or higher. Alternative transports remain a proposal in [cfr-architecture issue 8](https://github.com/GovStackWorkingGroup/cfr-architecture/issues/8). |
| [Opaque client-generated keys](#opaque-client-generated-keys) | `govstack-cfr-data#req-5` recommends input validation. The specific `400` response is proposed. The key syntax is in [§14.1](../part-d/14-idempotency.md#141-idempotency-key-on-non-idempotent-posts). |
| [Replay returns original response](#replay-returns-original-response) | Proposed addition. |
| [Key reuse and fingerprint mismatch](#key-reuse-and-fingerprint-mismatch) | Proposed addition. |
| [Honour the request language](#honour-the-request-language) | `govstack-cfr-quality#req-8` recommends localisation for user-facing interfaces. API language negotiation is proposed. |
| [Never translate stable content](#never-translate-stable-content) | Proposed addition. |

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

## Every field error in one response <a href="#every-field-error-in-one-response" id="every-field-error-in-one-response"></a>

> A response that reports field-level errors under §11.4 **SHOULD** include every such error found in the request, not only the first, so a client can correct them in one round.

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

## Guide and CFR cross-references <a href="#guide-and-cfr-cross-references" id="guide-and-cfr-cross-references"></a>

These references show related requirements. They do not establish formal inheritance or change the status of any proposal. See [§1.3](../1-introduction.md#13-relationship-to-existing-govstack-documents) for the guide's status.

| Related guide content | CFR requirement and relationship |
|---|---|
| §2.1, and the repository conventions [one canonical OpenAPI entrypoint](../part-e/20-conformance-and-validation.md#one-canonical-openapi-entrypoint) and [no divergent OpenAPI copies](../part-e/20-conformance-and-validation.md#no-divergent-openapi-copies) | `govstack-cfr-quality#req-4`. OpenAPI versions, discovery, and validation for applicable HTTP APIs. |
| §16.2, and the draft profile [§3](../profile-events/3-asyncapi-document-standards.md) and [§17](../profile-events/17-asyncapi-channel-rules.md) | `govstack-cfr-architecture#req-19`. AsyncAPI and CloudEvents documentation for asynchronous interfaces. |
| §5.1, §18.1, §18.4 | `govstack-cfr-architecture#req-3`. Explicit versioning and compatibility. |
| §6.1, §14.1, and [§6 good practice](../part-b/6-http-methods.md#return-204-from-a-synchronous-hard-delete) on DELETE responses | `govstack-cfr-architecture#req-5`. HTTP and idempotency behaviour. |
| §8.6, and the draft profile [§17.3](../profile-events/17-asyncapi-channel-rules.md#173-no-personal-data-in-channels) | `govstack-cfr-architecture#req-6`. Data-protection constraints for addresses and metadata. |
| §8.4, §11.2, and the draft profile [§17.8](../profile-events/17-asyncapi-channel-rules.md#178-message-headers-and-idempotency-metadata) | `govstack-cfr-architecture#req-13`. Trace Context and correlation. |
| §5.10 | `govstack-cfr-architecture#req-15`. Informative reference to CFR health requirements. |
| §16.2, and [§15 good practice](../part-d/15-asynchronous-operations.md#completion-notification-by-webhook) on completion notification | `govstack-cfr-architecture#req-14`. Callbacks and completion notifications. |
| §18.5, and the draft profile [§18.7](../profile-events/18-asyncapi-deprecation.md#187-asyncapi-deprecation-metadata) | `govstack-cfr-architecture#req-17`. Consumer-visible deprecation. |
| §9.8, §18.4 | `govstack-cfr-architecture#req-18`. Tolerant-reader and additive-change behaviour. |
| §19.4 | `govstack-cfr-quality#req-8`. Localisation of user-facing interfaces. |
| §13.1 to §13.6, and the draft profile [§17.10](../profile-events/17-asyncapi-channel-rules.md#1710-security-schemes-cover-every-operation) | `govstack-cfr-security#req-3`. OIDC, OAuth, and service authentication declarations. |
| §11.2, §11.4 | `govstack-cfr-security#req-16`. Structured validation errors without exposed internals. |
| [UTF-8 text encoding](#utf-8-text-encoding) | `govstack-cfr-data#req-1`. Immutable UTF-8 requirement. |
| §10.2 | `govstack-cfr-data#req-2`. Immutable UTC timestamp requirement. |
| §9.1, §10.2, §10.4, §10.5, §10.7 | `govstack-cfr-data#req-3`. Interoperable data representations and code lists. |
| [Protected transport](#protected-transport) | `govstack-cfr-security#req-1`. Immutable HTTPS and TLS requirement. |
