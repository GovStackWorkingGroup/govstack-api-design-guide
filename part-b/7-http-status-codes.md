---
description: "Rules for creation responses, input errors, and complete response declarations, with good practice for other status codes, caching, and concurrency."
---

# 7. HTTP status codes

{% hint style="info" %}
**Intent.** Status codes are part of the contract. Same outcome, same code, across BBs.

**Applies to:** OpenAPI surface only (HTTP/REST).
{% endhint %}

## 7.2 201 Created with Location <a href="#72-201-created-with-location" id="72-201-created-with-location"></a>

<!-- rule-class: M+R -->

A resource creation that completes during the request **MUST** use `201 Created`. The response **MUST** include a `Location` header pointing to the created resource. An operation that has only been accepted for later processing **MUST NOT** return `201`; it **MUST** use `202` under [§15.1](../part-d/15-asynchronous-operations.md#151-202-with-operation-location).

Whether an operation creates a resource or merely accepts work requires semantic review. The linter checks declared response structure; an operation's name alone does not establish its creation semantics.

When the requested operation is the creation of a job or Operation resource and that resource is addressable when the response returns, the creation is complete: `201 Created` with `Location` applies even though the work the job represents is still running. `202` under [§15.1](../part-d/15-asynchronous-operations.md#151-202-with-operation-location) is for the case where the request has only been accepted and the requested resource is not yet addressable. In both cases the running state of the job does not imply that the business work succeeded (RFC 9110 §15.3.2 and §15.3.3).

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter checks that every declared `201` response includes a `Location` header. A reviewer checks that the operation really completes a creation, that accepted-only work uses `202`, and that the header points to the created resource.
<!-- verification:end -->

## 7.5 400 for malformed requests <a href="#75-400-for-malformed-requests" id="75-400-for-malformed-requests"></a>

<!-- rule-class: R -->

An operation that accepts path, query, header, or body input **MUST** declare `400 Bad Request` for malformed, unparseable, or structurally invalid input.

A well-formed request that violates domain validation or other semantic constraints **SHOULD** use `422 Unprocessable Content` (RFC 9110, formerly "Unprocessable Entity"). The use of `422` for an idempotency key reused with a different request is described in [the CFR proposal](../appendix/proposed-for-cfr.md#key-reuse-and-fingerprint-mismatch).

<!-- verification:start -->
**Verification:** Review or evidence assessment required.

The linter flags an operation with a request body or path or query parameters that declares no `400` response, through the baseline check under 7.14. A reviewer checks that `400` is used for malformed input and that well-formed requests that violate domain validation return `422`.
<!-- verification:end -->

## 7.14 All status codes declared <a href="#714-all-status-codes-declared" id="714-all-status-codes-declared"></a>

<!-- rule-class: M -->

Every operation **MUST** declare the status codes it can return. Declaring only `200` is forbidden. In particular, an operation **MUST** declare each response in the table below whenever its condition holds, and that response **MUST** carry what the table lists.

| Status code | Declared when | What the response carries |
| --- | --- | --- |
| A `2xx` that carries a body | The operation returns a success body. | At least one concrete media type, and a response schema for each declared media type. An empty schema, or a description without a schema, is not a response contract. |
| `204`, and any other response whose HTTP semantics prohibit a body | The operation returns such a response. | No response content. |
| `401 Unauthorized` | The operation requires authentication. It covers missing or invalid authentication. | A `WWW-Authenticate` header (RFC 9110). |
| `403 Forbidden` | The operation is secured and can reject an authenticated caller for insufficient permission. | Nothing beyond the error rules in [§11](../part-c/11-errors.md). |
| `404 Not Found` | The operation addresses a specific resource. It covers an absent resource and a resource whose existence is intentionally concealed (see the last paragraph). | Nothing beyond the error rules in [§11](../part-c/11-errors.md). |
| `500 Internal Server Error` | Always. | Nothing beyond the error rules in [§11](../part-c/11-errors.md). |

An empty collection **MUST** return `200` with an empty `items` array, not `404`.

A `default` response **MUST NOT** replace an explicitly required status code. Non-error responses **MUST** be declared explicitly. `default`, when used, **MUST** describe only otherwise unspecified errors and follow [§11.1](../part-c/11-errors.md#111-rfc-9457-problem-details).

Operations exposed through a gateway or dependent service **SHOULD** additionally declare the applicable `502`, `503`, and `504` responses. For an OAuth 2.0 bearer scheme ([§13.2](../part-d/13-authentication-and-authorisation.md#132-oauth-and-oidc-for-citizen-operations)), a `401` challenge for an invalid token **SHOULD** carry the RFC 6750 `invalid_token` error, and a challenge for a request containing no authentication credentials **SHOULD NOT** include an OAuth error code.

A BB **MAY** return `404` instead of `403` when concealing the existence of a forbidden resource is part of its documented security contract, as allowed by RFC 9110.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification.

The linter flags operations with fewer than two responses or no error response, operations under `paths` without a `500` response, and creation-like `POST` operations without `201` or `202`. It flags a missing `400`, `401`, `403` or `404` where a request body or parameters, security, scopes or a `{param}` path segment call for one, and a `401` without a `WWW-Authenticate` header. It flags a `2xx` media type with no schema or an empty one, and any `HEAD`, `204` or `205` response that declares content, across paths, webhooks and callbacks; `202` bodies are checked under 15.1. A `2xx` with no `content` and wildcard media types such as `*/*` are not flagged. A reviewer checks completeness, use of `default`, the `502`, `503` and `504` responses behind a gateway or dependent service, the `WWW-Authenticate` challenge value, other operations that can reject a caller, any documented choice of `404` over `403`, that an empty collection returns `200` with an empty `items` array, and that every response carrying a body declares a concrete media type.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

The points below are advice, not rules. They carry no conformance weight. Where the linter has a check for one of them, it reports at most a warning.

### 200 for successful reads <a href="#200-for-successful-reads" id="200-for-successful-reads"></a>

Return `200 OK` for a successful read. Use it also for a completed action that is not a creation and returns a representation. Creation uses `201` ([§7.2](#72-201-created-with-location)), and work accepted for later uses `202` ([§15.1](../part-d/15-asynchronous-operations.md#151-202-with-operation-location)).

### 204 for responses with no body <a href="#204-for-responses-with-no-body" id="204-for-responses-with-no-body"></a>

Return `204 No Content` for a successful synchronous `DELETE`, and for any other successful operation that has no representation to return. Send no response body with it. Prefer `204` to a `200` with an empty body, so clients can tell from the status alone that there is nothing to read.

### 409 for state conflicts <a href="#409-for-state-conflicts" id="409-for-state-conflicts"></a>

Declare `409 Conflict` on an operation that creates a uniquely keyed resource, performs a state transition, or supports idempotent retry, when the request can conflict with the current resource or processing state. This covers an illegal state transition, and a retry that arrives while the original request is still in flight (see [the CFR proposal](../appendix/proposed-for-cfr.md#key-reuse-and-fingerprint-mismatch)). A failed conditional request uses `412`, not `409` (see [If-Match and 412](#if-match-and-412-for-optimistic-concurrency)).

### 410 for permanent removal <a href="#410-for-permanent-removal" id="410-for-permanent-removal"></a>

Use `410 Gone` only when the server knows that a resource or endpoint has been permanently removed. In every other case, use `404`. A client that receives `410` can safely stop asking, so the code is only useful when it is certain.

### 429 for rate limits <a href="#429-for-rate-limits" id="429-for-rate-limits"></a>

Declare `429 Too Many Requests` on an operation that enforces a caller-visible rate limit. Give it a `Retry-After` header, as described in [§8 good practice](8-headers.md#rate-limit-headers).

### ETag and If-None-Match <a href="#etag-and-if-none-match" id="etag-and-if-none-match"></a>

On an endpoint that returns a single resource, advertise an `ETag` response header derived from the selected representation. Collection responses, including paginated pages, can advertise one too. A `GET` client can then send `If-None-Match` and receive `304 Not Modified` when nothing has changed, which saves transfer for clients that poll.

### If-Match and 412 for optimistic concurrency <a href="#if-match-and-412-for-optimistic-concurrency" id="if-match-and-412-for-optimistic-concurrency"></a>

Support optimistic concurrency on `PUT` and `PATCH` endpoints, so two clients cannot silently overwrite each other's changes. An endpoint that supports it accepts `If-Match` carrying a strong `ETag`, provides a strong validator suitable for the strong comparison `If-Match` requires, and returns `412 Precondition Failed` when the resource has changed. Use `412`, not `409`, for any failed conditional precondition, and keep `409` for conflicts that a precondition does not express. An endpoint that requires a conditional write returns `428 Precondition Required` when `If-Match` is absent.

### 405 with an Allow header <a href="#405-with-an-allow-header" id="405-with-an-allow-header"></a>

When the target resource does not support the request method, return `405 Method Not Allowed` with an `Allow` header that lists the methods the resource supports. RFC 9110 requires the header. Declare it on every `405` response in the specification so clients can rely on it.
