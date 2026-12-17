---
description: "Rules for creation responses, input errors, and complete response declarations, with good practice for other status codes, caching, and concurrency."
---

# 7. HTTP status codes

{% hint style="info" %}
**Intent.** Status codes are part of the API contract. Building Blocks use the same code for the same outcome.

**Applies to:** OpenAPI surface only (HTTP/REST).
{% endhint %}

## 7.2 Return 201 and Location when creation completes <a href="#72-201-created-with-location" id="72-201-created-with-location"></a>

<!-- rule-class: M+R -->

If the requested resource is created during the request, the operation **MUST** return `201 Created`. The response **MUST** include a `Location` header pointing to that resource. If the operation only accepts work for later processing, it **MUST NOT** return `201`. It **MUST** return `202` under [§15.1](../part-d/15-asynchronous-operations.md#151-202-with-operation-location).

For a job that is still running, check which resource the client asked to create.

- If the client asked to create the job or Operation resource and can already address it when the server returns the response, return `201 Created` with `Location`. Creation is complete even though the job is running.
- If the server has only accepted the request and the requested resource is not yet addressable, return `202` under [§15.1](../part-d/15-asynchronous-operations.md#151-202-with-operation-location).

In either case, a running job does not establish that the business work succeeded (RFC 9110 §15.3.2 and §15.3.3). An operation's name alone cannot establish whether it creates a resource or only accepts work. A reviewer checks that distinction. The linter checks the declared response structure.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter checks each declared `201` response for a `Location` header. A reviewer checks that completed creation uses `201` and that `Location` points to the created resource. Work accepted for later processing calls for `202`.
<!-- verification:end -->

## 7.5 Declare 400 for malformed requests <a href="#75-400-for-malformed-requests" id="75-400-for-malformed-requests"></a>

<!-- rule-class: R -->

An operation that accepts input in the path, query, headers or body **MUST** declare `400 Bad Request` for malformed input, input the server cannot parse or input with an invalid structure.

Count a header only when the operation rejects malformed values. An invalid `traceparent` starts a new trace under [§8.4](8-headers.md#84-w3c-trace-context-correlation), so that header alone does not require a `400` response.

If a well-formed request violates a domain rule or another semantic constraint, the operation **SHOULD** return `422 Unprocessable Content` (RFC 9110, formerly "Unprocessable Entity").

**Example (informative).** A registration application expects a date of birth as a string. Sending an array instead is a structural error (`400`). A correctly formatted date in the future violates the rule that applicants must already be born (`422`). For either response, see [how to identify the field](../part-c/11-errors.md#114-field-level-errors-array).

For the use of `422` when a client reuses an idempotency key with a different request, see [the CFR proposal](../appendix/proposed-for-cfr.md#key-reuse-and-fingerprint-mismatch).

<!-- verification:start -->
**Verification:** Review required.

The §7.14 check flags a missing `400` when an operation accepts a body, path parameter or query parameter. Header input alone does not trigger it. A reviewer checks that operations that reject malformed input declare `400`, including those that reject a header. An invalid `traceparent` triggers a new trace instead. For well-formed requests that fail domain validation, the reviewer checks the recommendation to use `422`.
<!-- verification:end -->

## 7.14 Declare every status code the operation can return <a href="#714-all-status-codes-declared" id="714-all-status-codes-declared"></a>

<!-- rule-class: M -->

Every operation **MUST** declare the status codes it can return. Declaring only `200` is forbidden. When a condition in the table applies, the operation **MUST** declare the corresponding response. The response **MUST** include the required headers and follow the content rules in that row.

| Status code | When to declare it and what to include |
| --- | --- |
| `2xx` with a body | For a success response with a body, declare at least one concrete media type. Give each declared media type a response schema. An empty schema or a description alone is insufficient. |
| `204` or any response for which HTTP prohibits a body | If the operation can return this response, omit response content. |
| `401 Unauthorized` | When the operation requires authentication, declare this response for missing or invalid credentials. Include a `WWW-Authenticate` header (RFC 9110). |
| `403 Forbidden` | When the operation is secured and can refuse an authenticated caller who lacks permission. |
| `404 Not Found` | When the operation addresses a specific resource. This covers absent resources and those whose existence the server deliberately conceals. |
| `500 Internal Server Error` | Always. |

The error rules in [§11](../part-c/11-errors.md) apply to `403`, `404` and `500` without additional response requirements here.

For an empty collection, the operation **MUST** return `200` with an empty `items` array. The collection still exists, so `404` does not apply.

A `default` response **MUST NOT** replace an explicitly required code. The operation **MUST** declare each non-error response explicitly. If present, `default` **MUST** cover only otherwise unspecified errors and follow [§11.1](../part-c/11-errors.md#111-rfc-9457-problem-details).

Operations exposed through a gateway or dependent service **SHOULD** also declare the applicable `502`, `503` and `504` responses.

For an OAuth 2.0 bearer scheme ([§13.2](../part-d/13-authentication-and-authorisation.md#132-oauth-and-oidc-for-citizen-operations)), a `401` challenge for an invalid token **SHOULD** include the RFC 6750 `invalid_token` error. If the request contains no authentication credentials, the challenge **SHOULD NOT** include an OAuth error code.

A Building Block **MAY** return `404` instead of `403` if its documented security contract calls for concealing the existence of a forbidden resource. RFC 9110 allows this choice.

<!-- verification:start -->
**Verification:** Partial linter check.

Under `paths`, the linter checks for at least two responses, a non-`2xx` response and an explicit `500`. It looks for `400` with body, path or query input, `401` with security requirements, `403` with scopes and `404` with a path placeholder. For all eight HTTP methods it checks `401` for `WWW-Authenticate`. It warns when a `POST` whose `operationId` suggests creation declares neither `201` nor `202`. Across paths, webhooks and callbacks it checks numeric `2xx` responses. Section 15.1 covers `202` bodies separately. The linter flags content on successful `HEAD`, `204` and `205` responses. Otherwise it skips absent `content` and checks declared media types for non-empty schemas. It accepts wildcards such as `*/*`. A reviewer checks completeness, concrete media types, `default`, challenge values and applicable gateway or dependency errors (`502`, `503`, `504`). Review also covers other operations that can reject callers and any documented use of `404` instead of `403`. An implementation test checks that an empty collection returns `200` with an empty `items` array.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

This advice is optional. Where the linter checks it, it reports at most a warning.

### 200 for successful reads <a href="#200-for-successful-reads" id="200-for-successful-reads"></a>

If a successful read returns a representation, [§6.6](6-http-methods.md#66-post-search-for-complex-queries) requires `200 OK`. Use `200` for other successful reads and for a completed action that is not a creation and returns a representation. Creation uses `201` ([§7.2](#72-201-created-with-location)), and work accepted for later uses `202` ([§15.1](../part-d/15-asynchronous-operations.md#151-202-with-operation-location)).

### 204 for responses with no body <a href="#204-for-responses-with-no-body" id="204-for-responses-with-no-body"></a>

Return `204 No Content` for a successful synchronous `DELETE`, and for any other successful operation that has no representation to return. Send no response body with it. Prefer `204` to a `200` with an empty body, so clients can tell from the status alone that there is nothing to read.

### 409 for state conflicts <a href="#409-for-state-conflicts" id="409-for-state-conflicts"></a>

Declare `409 Conflict` on an operation that creates a uniquely keyed resource, performs a state transition, or supports idempotent retry, when the request can conflict with the current resource or processing state. This covers an illegal state transition, and a retry that arrives while the original request is still in flight (see [the CFR proposal](../appendix/proposed-for-cfr.md#key-reuse-and-fingerprint-mismatch)). A failed conditional request uses `412`, not `409` (see [If-Match and 412](#if-match-and-412-for-optimistic-concurrency)).

### 410 for permanent removal <a href="#410-for-permanent-removal" id="410-for-permanent-removal"></a>

Use `410 Gone` only when the server knows that a resource or endpoint has been permanently removed. In every other case, use `404`. A client that receives `410` can safely stop asking, so the code is only useful when it is certain.

### 429 for rate limits <a href="#429-for-rate-limits" id="429-for-rate-limits"></a>

Declare `429 Too Many Requests` on an operation that enforces a caller-visible rate limit. Give it a `Retry-After` header, as described in [§8 good practice](8-headers.md#rate-limit-headers).

### ETag and If-None-Match <a href="#etag-and-if-none-match" id="etag-and-if-none-match"></a>

On an endpoint that returns a single resource that clients can cache, advertise an `ETag` response header derived from the selected representation. Collection responses, including paginated pages, can advertise one too. A `GET` client can then send `If-None-Match` and receive `304 Not Modified` when nothing has changed, which saves transfer for clients that poll.

### If-Match and 412 for optimistic concurrency <a href="#if-match-and-412-for-optimistic-concurrency" id="if-match-and-412-for-optimistic-concurrency"></a>

Support optimistic concurrency on `PUT` and `PATCH` endpoints, so two clients cannot silently overwrite each other's changes. An endpoint that supports it accepts `If-Match` carrying a strong `ETag`, provides a strong validator suitable for the strong comparison `If-Match` requires, and returns `412 Precondition Failed` when the resource has changed. Use `412`, not `409`, for any failed conditional precondition, and keep `409` for conflicts that a precondition does not express. An endpoint that requires a conditional write returns `428 Precondition Required` when `If-Match` is absent.

### 405 with an Allow header <a href="#405-with-an-allow-header" id="405-with-an-allow-header"></a>

When the target resource does not support the request method, return `405 Method Not Allowed` with an `Allow` header that lists the methods the resource supports. RFC 9110 requires the header. Declare it on every `405` response in the specification so clients can rely on it.
