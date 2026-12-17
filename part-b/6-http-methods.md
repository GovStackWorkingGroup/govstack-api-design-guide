---
description: "Rules on safe GET, registered PATCH formats and read-only POST search, with good practice for POST, DELETE and bulk changes."
---

# 6. HTTP methods

{% hint style="info" %}
**Intent.** Clients, caches and gateways rely on the meaning of each HTTP method in RFC 9110. Changing that meaning can cause failures without warning.

**Applies to:** OpenAPI surface only (HTTP/REST).
{% endhint %}

## 6.1 Respect HTTP method safety and idempotency <a href="#61-get-is-safe-and-idempotent" id="61-get-is-safe-and-idempotent"></a>

<!-- rule-class: M+R -->

The documented effect of an operation **MUST NOT** violate the safety or idempotency guarantees that RFC 9110 gives its HTTP method. A `GET` request **MUST NOT** carry a body.

| Method | Safe | Idempotent |
| --- | --- | --- |
| `GET`, `HEAD`, `OPTIONS`, `TRACE` | Yes | Yes |
| `PUT`, `DELETE` | No | Yes |
| `POST`, `PATCH` | No | No |

With a safe method, the client requests no change to server state. For example, reading an application with `GET` cannot be the action that approves it. The server can still log the request.

An idempotent method has the same intended effect on the server whether the client sends an identical request once or several times. A repeated `DELETE` can return a different response while leaving the resource deleted.

“No” means the method gives no such guarantee. An individual operation can still be safe or idempotent, as with a `POST` search under [§6.6](#66-post-search-for-complex-queries). See [§14.1](../part-d/14-idempotency.md#141-idempotency-key-on-non-idempotent-posts) for how to make a `POST` safe to retry.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter flags a `requestBody` on any `GET` operation. A reviewer compares each operation's documented effects with its method's safety and idempotency guarantees. Implementation tests check those effects. For example, a `GET` leaves the resource unchanged and repeating an identical `PUT` or `DELETE` has no further intended effect.
<!-- verification:end -->

## 6.4 Use a registered patch format for PATCH <a href="#64-patch-uses-a-registered-patch-format" id="64-patch-uses-a-registered-patch-format"></a>

<!-- rule-class: M+R -->

A `PATCH` request body **MUST** use a registered patch media type. The operation **MUST** document how the patch applies a partial update to the resource. If the request does not use one of the patch media types the operation documents, the server **MUST** reject it with `415 Unsupported Media Type`. The operation declares this response under [§7.14](7-http-status-codes.md#714-all-status-codes-declared).

For simple object updates, the default **SHOULD** be JSON Merge Patch (RFC 7396) with `application/merge-patch+json`. Under RFC 7396, setting a member to `null` in a merge patch removes that member. Even for a nullable field, this cannot set the field's value to JSON `null`.

An endpoint **MAY** use JSON Patch (RFC 6902) with `application/json-patch+json` or another suitable registered patch format if it needs to distinguish setting a field to `null` from removing it, or to update individual array elements.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter flags a `PATCH` body that declares neither `application/merge-patch+json` nor `application/json-patch+json`, or offers plain `application/json`. It also flags a missing `415` response. Using only another registered patch format still triggers the first check. A reviewer checks the chosen format and documented patch semantics. An implementation test sends an unsupported patch media type and checks for `415`.
<!-- verification:end -->

## 6.6 Return 200 when a successful read returns a representation <a href="#66-post-search-for-complex-queries" id="66-post-search-for-complex-queries"></a>

<!-- rule-class: M+R -->

A successful read that returns a representation **MUST** return `200`. This also applies to a read that uses `POST`. A `201` response indicates creation.

A read operation **MAY** use `POST` with a request body if the inputs are sensitive, structured, too large for a URL or governed by a documented contract that puts them in the body. Use an action sub-resource under [§5.8](5-url-structure-and-versioning.md#58-actions-as-sub-resources).

- `POST /v1/policies/lookup` illustrates an exact lookup or resolution that returns one resource. Using `POST` alone does not introduce pagination.
- `POST /v1/policies/search` illustrates a collection search. It follows [§12.8](../part-c/12-pagination-filtering-sorting.md#128-simple-equality-filtering).

The operation description explains how the operation selects records and what it returns. Its request schema can define named selectors without a generic query language.

A read-only `POST` needs no `Idempotency-Key` under [§14.1](../part-d/14-idempotency.md#141-idempotency-key-on-non-idempotent-posts). “Read-only” describes the operation's effects. It does not change the HTTP semantics of `POST` or make the response automatically cacheable.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

For `POST` paths ending in `/search` or `/lookup`, the linter checks that the operation declares `200` and omits `201`. A reviewer identifies other read-only `POST` operations and checks the response for a single resource or a collection.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

This advice is optional. Where the linter checks it, it reports at most a warning.

### Use POST to create resources and perform actions <a href="#use-post-to-create-resources-and-perform-actions" id="use-post-to-create-resources-and-perform-actions"></a>

Use `POST` to create a resource whose identifier the server assigns, or to perform an action that no other HTTP method expresses. Return `201 Created` when the creation completes during the request, and `202 Accepted` with an Operation resource when the work is accepted but not finished. For a completed action that creates nothing, return `200 OK` with a result or `204 No Content` without one. A `POST` action can be naturally idempotent, or made retry-safe as described in [§14](../part-d/14-idempotency.md).

### Return 204 from a synchronous hard delete <a href="#return-204-from-a-synchronous-hard-delete" id="return-204-from-a-synchronous-hard-delete"></a>

A `DELETE` that removes a resource synchronously and permanently returns `204 No Content` with no body. A soft delete or an asynchronous delete (for example with audit retention or an undo window) can instead return `200` with a body that describes the resulting state, or `202` with an Operation as described in [§15](../part-d/15-asynchronous-operations.md). Avoid other success codes on `DELETE`, such as `201` or `206`.

### Require an explicit selection for bulk changes <a href="#require-an-explicit-selection-for-bulk-changes" id="require-an-explicit-selection-for-bulk-changes"></a>

Give every `PUT`, `PATCH` or `DELETE` whose target is a collection, rather than one identified resource, at least one explicit selection parameter. Do not offer an operation that changes or deletes every record when it is called with no criteria. Do not expose `PUT`, `PATCH` or `DELETE` on append-only resources such as audit logs, event logs and ledgers. Existing BB specifications have contained both mutable audit logs and filter-less bulk updates or deletes that could rewrite or destroy a whole registry.
