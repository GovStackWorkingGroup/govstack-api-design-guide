---
description: "Rules on safe GET, registered PATCH formats and read-only POST search, with good practice for POST, DELETE and bulk changes."
---

# 6. HTTP methods

{% hint style="info" %}
**Intent.** Each HTTP method has one meaning, set by HTTP itself (RFC 9110). Clients, caches and gateways act on that meaning, so a BB that gives a method another meaning breaks them without warning.

**Applies to:** OpenAPI surface only (HTTP/REST).
{% endhint %}

## 6.1 GET is safe and idempotent <a href="#61-get-is-safe-and-idempotent" id="61-get-is-safe-and-idempotent"></a>

<!-- rule-class: M+R -->

`GET` **MUST** be safe and idempotent. Requests **MUST NOT** carry a body.

<!-- verification:start -->
**Verification:** Automated specification check. Semantic review is also required.

The linter flags a `requestBody` on any `GET` operation. A reviewer, and a test against a running implementation, check that the operation is actually safe and idempotent.
<!-- verification:end -->

## 6.4 PATCH uses a registered patch format <a href="#64-patch-uses-a-registered-patch-format" id="64-patch-uses-a-registered-patch-format"></a>

<!-- rule-class: M+R -->

`PATCH` partially updates a resource. Its request body **MUST** use a registered patch media type and the operation **MUST** document the selected patch semantics. A request that does not use one of the patch media types the operation documents **MUST** be rejected with `415 Unsupported Media Type`, a status the operation declares under [§7.14](7-http-status-codes.md#714-all-status-codes-declared).

JSON Merge Patch (RFC 7396) with `application/merge-patch+json` **SHOULD** be the default for simple object updates. Under RFC 7396 a member set to `null` means "remove this member", so Merge Patch cannot set a nullable field *to* JSON `null`. It can only remove it.

Endpoints where setting a field to `null` must be distinguishable from removing it, or which need element-wise array mutation, **MAY** use RFC 6902 JSON Patch via `application/json-patch+json` or another registered format suited to the contract.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter flags a `PATCH` request body that lacks `application/merge-patch+json` or offers plain `application/json`, and a `PATCH` operation that declares no `415` response. An operation that deliberately uses only another registered patch format is flagged too. A reviewer checks the documented patch semantics, and a test against a running implementation checks that an unsupported patch media type is actually rejected with `415`.
<!-- verification:end -->

## 6.6 POST search for complex queries <a href="#66-post-search-for-complex-queries" id="66-post-search-for-complex-queries"></a>

<!-- rule-class: M+R -->

A successful read returning a representation **MUST** return `200`, not `201`, also when it uses `POST`.

A read operation **MAY** use `POST` with a request body when inputs are sensitive, structured, too large for a URL, or governed by a documented body-based contract. This includes exact lookup or resolution returning a single resource, as well as collection search. The path is an action sub-resource under [§5.8](5-url-structure-and-versioning.md#58-actions-as-sub-resources), for example `POST /v1/policies/lookup` or `POST /v1/policies/search`.

Exact lookup is a single-resource operation: it does not acquire pagination merely because it uses POST. Collection search follows [§12.8](../part-c/12-pagination-filtering-sorting.md#128-simple-equality-filtering). The operation description states its selection and result semantics; its request schema can define named selectors without requiring a generic query language. Read-only POSTs do not require an `Idempotency-Key` under [§14.1](../part-d/14-idempotency.md#141-idempotency-key-on-non-idempotent-posts). Read-only describes the operation's effects; it does not change the HTTP method semantics or make POST automatically cacheable.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter checks that a `POST` on a path ending in `/search` or `/lookup` declares `200` and not `201`. A reviewer finds other read-only `POST` operations and checks their single-resource or collection semantics.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

The points below are advice, not rules. They carry no conformance weight. Where the linter has a check for one of them, it reports at most a warning.

### Use POST to create resources and perform actions <a href="#use-post-to-create-resources-and-perform-actions" id="use-post-to-create-resources-and-perform-actions"></a>

Use `POST` to create a resource whose identifier the server assigns, or to perform an action that no other HTTP method expresses. Return `201 Created` when the creation completes during the request, and `202 Accepted` with an Operation resource when the work is accepted but not finished. For a completed action that creates nothing, return `200 OK` with a result or `204 No Content` without one. A `POST` action can be naturally idempotent, or made retry-safe as described in [§14](../part-d/14-idempotency.md).

### Return 204 from a synchronous hard delete <a href="#return-204-from-a-synchronous-hard-delete" id="return-204-from-a-synchronous-hard-delete"></a>

A `DELETE` that removes a resource synchronously and permanently returns `204 No Content` with no body. A soft delete or an asynchronous delete (for example with audit retention or an undo window) can instead return `200` with a body that describes the resulting state, or `202` with an Operation as described in [§15](../part-d/15-asynchronous-operations.md). Avoid other success codes on `DELETE`, such as `201` or `206`.

### Require an explicit selection for bulk changes <a href="#require-an-explicit-selection-for-bulk-changes" id="require-an-explicit-selection-for-bulk-changes"></a>

Give every `PUT`, `PATCH` or `DELETE` whose target is a collection, rather than one identified resource, at least one explicit selection parameter. Do not offer an operation that changes or deletes every record when it is called with no criteria. Do not expose `PUT`, `PATCH` or `DELETE` on append-only resources such as audit logs, event logs and ledgers. Existing BB specifications have contained both mutable audit logs and filter-less bulk updates or deletes that could rewrite or destroy a whole registry.
