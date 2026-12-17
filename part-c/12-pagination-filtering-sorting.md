---
description: "Mandatory pagination for collections, cursor and offset envelopes, page-size bounds, and conventions for sorting, filtering and field selection."
---

# 12. Pagination, filtering, sorting

{% hint style="info" %}
**Intent.** Clients can read a large collection one page at a time.

**Applies to:** OpenAPI surface only (HTTP/REST). For AsyncAPI streams, see [§17 of the draft profile](../profile-events/17-asyncapi-channel-rules.md) on delivery and replay.
{% endhint %}

## 12.1 Paginate collection responses <a href="#121-collections-must-paginate" id="121-collections-must-paginate"></a>

<!-- rule-class: M+R -->

Endpoints that return collections **MUST** paginate. Unbounded responses are forbidden. The standard endpoints in [§5.10](../part-b/5-url-structure-and-versioning.md#510-standard-unversioned-endpoints) are outside this section because they do not return collections.

An endpoint **MAY** return a collection without pagination if the specification fixes its size and the schema declares the bound with `maxItems`. An expectation that the collection will stay small gives integrators and linters no limit to check.

A single resource **MAY** include schema-defined subobjects and bounded arrays without a separate Page envelope for each. The representation schema or domain profile defines the bounds. For arrays in JSON Schema, it uses `maxItems`. GovStack sets no universal limit on the number of related resources.

If the complete result permitted for the caller exceeds the bound, a complete embedded view **MAY** return a documented overflow error. Adding relationships does not by itself require pagination within the view. If callers can continue beyond the bound, they do so through a documented relationship, resource, or query that follows [§12.2](#122-cursor-pagination-by-default) or [§12.6](#126-offset-pagination-envelope). Separate endpoints for unbounded collections still require pagination.

The contract states whether an embedded array is complete for the declared selection and the caller's permissions, or contains only a subset. It describes how selection or continuation works without requiring disclosure of hidden relationships.

An API cannot silently truncate an array it describes as complete. The documented selection and disclosure rules determine what an absent or empty array means. Other relationships may still exist.

**Example (informative).** A household response includes all members visible to the caller without a separate Page envelope. This API sets a limit of 50 members. If the caller can see 51 members, the API returns its documented overflow error. Returning just the first 50 would make the result incomplete. The limit belongs to this example only.

```yaml
type: object
properties:
  members:
    type: array
    maxItems: 50
    items:
      type: object
      properties:
        id:
          type: string
```

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter looks for `pageSize` or `offset` on `GET` paths that do not end in a path parameter. It skips §5.10 endpoints, collections bounded by `maxItems` and explicit single-object responses without pagination controls. A reviewer identifies collections, checks nested bounds and reviews what counts as a complete result for the caller.
<!-- verification:end -->

## 12.2 Use cursor pagination by default <a href="#122-cursor-pagination-by-default" id="122-cursor-pagination-by-default"></a>

<!-- rule-class: M+R -->

Pagination **MUST** use cursors by default, with optional query parameters `pageSize` and `cursor`. This follows Google AIP-158 with `cursor` in place of `pageToken`. For searches that use a request body, [§12.8](#128-simple-equality-filtering) places the controls in that body.

**Specification.** For cursor pagination, the specification **MUST** document the default and maximum values for `pageSize`. Each BB chooses these values. Offset pagination uses `limit` instead ([§12.6](#126-offset-pagination-envelope)).

The specification **MUST** document when cursors expire and define a deterministic default order with a unique tie-breaker. This makes page boundaries clear even when records arrive at the same time. The API can define that order without letting callers choose a sort order.

**Cursor.** A cursor **MUST** be URL-safe, opaque, and protected against tampering. Encoding a readable internal value in base64 is insufficient. A cursor **MUST NOT** contain personal data, grant authority, or bypass authorization on a later request.

**Client.** Clients **MUST NOT** parse or construct cursors. On the next request, the filter and sort arguments **MUST** match those that produced the cursor.

**Server.** The server **MUST** re-authorize each page request. If the filter or sort arguments differ, or if the cursor is malformed or expired, the server **MUST** return `400` with a stable Problem `type`.

**Response.** The response envelope **MUST** be `{ items: [...], pageInfo: { nextCursor, total? } }`. GraphQL Relay Connections inspired the `pageInfo` wrapper. GovStack uses a flat `items` array and one field for continuation.

`nextCursor` **MUST** be a non-empty string when the client can continue. It **MUST** be `null` on the final page. The schema **MUST** explicitly allow `null` (`type: [string, "null"]`).

When present, `total` **MUST** state whether the count is exact or estimated and whether it describes the collection as it was on the first page or as it is now.

The response **MAY** omit `total` when the count is expensive to compute. This also applies to the offset envelope in [§12.6](#126-offset-pagination-envelope).

**Finding the last page.** A page **MAY** contain fewer than `pageSize` items, even zero items, and still include a continuation cursor. Clients use `nextCursor` to determine when to stop. There is no separate `hasMore` field. A continuation cursor does not guarantee that a later page has matching items.

**Changing page size.** A specification **MAY** fix the effective `pageSize` for the sequence of requests and document what happens if the client omits or changes it. Otherwise, the client can change `pageSize` between requests.

An operation can use offset pagination instead if its data source supports stable offsets and the specification documents the choice. See [§12.6](#126-offset-pagination-envelope).

A cursor can contain an upstream continuation token or refer to state that an adapter maintains. Cursor pagination does not prescribe an implementation or guarantee a snapshot. The operation description can explain whether clients read a live collection or a snapshot and how concurrent changes affect results.

**Example (informative).** This page omits `total`. The client can send `nextCursor` as `cursor` to request another page.

```json
{
  "items": [
    { "id": "0d4b2a4e-3f5d-4a83-9b0e-6f2e8d1c7a90", "status": "ACTIVE" },
    { "id": "8a1f9c2b-7e64-4f0d-8a3b-2c5d9e0f1b47", "status": "PENDING_REVIEW" }
  ],
  "pageInfo": {
    "nextCursor": "pgn_7JpQ9m2W4xK8fR3cT6vN1"
  }
}
```

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

**File check.** For collection `GET` operations without `offset`, the linter looks for `cursor` and a `pageSize` with a `default` and a `maximum`. In the declared `200` `application/json` schema it checks for required `items` and `pageInfo`, a required `nextCursor` (non-empty string or `null`) and no `hasMore`. It allows `total`. With `offset`, the linter checks the default and maximum only if the operation declares `pageSize`. These checks skip §5.10 endpoints and collections bounded by `maxItems`. **Specification review.** Check cursor expiry, default order and the unique tie-breaker. If present, does `total` describe an exact or estimated count, and for which point in time? **Implementation test.** Check cursor integrity, authorisation on each page, cursor reuse with unchanged filters and sort order and the final `null`. Check for `400` with a stable problem type on an expired or malformed cursor or a change to filters or sorting.
<!-- verification:end -->

## 12.6 Return offset and limit for offset pagination <a href="#126-offset-pagination-envelope" id="126-offset-pagination-envelope"></a>

<!-- rule-class: M+R -->

An operation that uses offset pagination **MUST** return the flat envelope `{ items, offset, limit, total? }`. The cursor envelope in [§12.2](#122-cursor-pagination-by-default) uses `pageInfo` instead.

If the operation omits `total` as allowed by [§12.2](#122-cursor-pagination-by-default), the specification **MUST** state that it does so. In that case, a page with fewer than `limit` items ends the sequence. This includes an empty page.

An operation **MAY** use offset pagination if its data source supports stable offsets and the specification documents the choice. Each operation supports exactly one pagination contract. Clients cannot negotiate which envelope they receive.

**Example (informative).** This administrative list uses offset pagination and includes `total`.

```json
{
  "items": [
    { "id": "b7f3d9e0-1a2b-4c5d-8e9f-0a1b2c3d4e5f", "name": "Civil registration office 12" }
  ],
  "offset": 0,
  "limit": 20,
  "total": 134
}
```

<!-- verification:start -->
**Verification:** Automated specification check and semantic review.

For collection `GET` operations with `offset`, the linter checks the declared `200` JSON schema. It looks for required `items`, `offset` and `limit`, an array for `items` and an integer for any `total`. It does not check the `limit` request parameter. A reviewer checks that the specification documents any omission of `total`. In that case, an implementation test checks that a short or empty page ends traversal.
<!-- verification:end -->

## 12.7 Document sort fields and order <a href="#127-sort-parameter-convention" id="127-sort-parameter-convention"></a>

<!-- rule-class: M -->

If an API supports sorting, it **MUST** document the parameter, allowed fields, direction syntax, default order, and a stable tie-breaker.

The default parameter **SHOULD** be `sort`, with `field` for ascending order, `-field` for descending order, and commas between criteria.

For a search or lookup with a JSON body, document the same ordering rules for the `sort` property. See the [request example](#1210-sparse-fieldsets-out-of-scope).

<!-- verification:start -->
**Verification:** Partial linter check.

The linter flags `orderBy`, `sortBy` and any `sort` parameter that lacks a string schema with a non-empty `pattern`. A reviewer checks what the pattern allows, the documented fields, direction syntax, default order and stable tie-breaker.
<!-- verification:end -->

## 12.8 Filter with query parameters or a body-based search <a href="#128-simple-equality-filtering" id="128-simple-equality-filtering"></a>

<!-- rule-class: M+R -->

A filter that contains personal data or another value that [§8.6](../part-b/8-headers.md#86-no-personal-data-in-addressable-locations) prohibits in URLs **MUST NOT** use a query parameter. It **MUST** use a documented search operation that takes the filter in the request body.

For a body-based search, the request body **MUST** carry the pagination controls. The response **MUST** use the corresponding envelope.

- **Cursor pagination.** Use `pageSize` and `cursor` with the envelope in [§12.2](#122-cursor-pagination-by-default). Each follow-up request **MUST** repeat the search criteria and sort values that produced its cursor.
- **Offset pagination.** Use `offset` and `limit` with the envelope in [§12.6](#126-offset-pagination-envelope). Each subsequent page request repeats the first request's search criteria and sort values.

Simple equality filters on fields that contain neither personal data nor secrets **SHOULD** use one query parameter per field. Complex filters and any filters containing personal data **SHOULD** use a request body, for example at `POST /v1/policies/search` under [§6.6](../part-b/6-http-methods.md#66-post-search-for-complex-queries). The prohibition on personal data in query parameters still applies.

The names `pageSize`, `cursor`, `offset`, `limit`, `sort`, and `fields` retain their pagination, sorting, and field-selection meanings. If a field has one of these names, its filter uses a different, documented parameter name.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter flags parameter names such as `field[gte]`, `filter` and `filters`. For `POST` paths ending in `/search` it checks the JSON body for `pageSize` and `cursor` or `offset` and `limit`. It checks the corresponding `200` response envelope. A reviewer checks equality filters, reserved names and whether personal data stays out of URLs. Implementation tests check that later requests repeat the search criteria and sort values.
<!-- verification:end -->

## 12.10 Reserve fields for top-level response selection <a href="#1210-sparse-fieldsets-out-of-scope" id="1210-sparse-fieldsets-out-of-scope"></a>

<!-- rule-class: M+R -->

The query parameter `fields` selects top-level response properties and **MUST NOT** serve any other purpose.

An API that supports field selection in the query string **MUST** accept `fields` as a comma-separated list of top-level response property names. For a collection, the names refer to properties of each item. The API **MUST** return the selected properties and any properties it always includes, such as identifiers and pagination envelope members. For an unknown name, it **MUST** return `400` with a stable Problem `type`.

**Example (informative).** A `POST /v1/items/search` or `POST /v1/items/lookup` operation can take selectors in the JSON body. Here `fields` is an array of names. The `sort` string orders the newest items first and uses `itemId` to break ties.

```json
{"fields": ["itemId", "createdAt"], "sort": "-createdAt,itemId"}
```

In this example, return `400` for an unknown field, a malformed sort expression or a `fields` value of the wrong type. A valid selection that violates a domain rule follows [§7.5](../part-b/7-http-status-codes.md#75-400-for-malformed-requests).

Some representations separate identifiers and source metadata from a single payload member, for example `{ "recordId": ..., "data": { ... } }`. In this case, callers select top-level properties of that member (`data` in the example). The API **MUST** document which member callers can select from. It always returns the identifiers and other envelope members.

Field selection **MUST NOT** give callers access to data they are not authorised to see ([§13](../part-d/13-authentication-and-authorisation.md)). Field selection alone does not meet data-minimisation obligations.

An API **MAY** support `fields`. APIs that do so follow the TM Forum first-level `fields` convention. Nested projection and query languages such as JSONPath are outside the scope of this rule.

<!-- verification:start -->
**Verification:** Automated specification check and semantic review.

When an operation declares a `fields` query parameter, the linter checks that it is optional and the operation declares `400` or `4XX`. It accepts a string or a string array in `form` style with `explode: false`. Only array items can use `enum`. A reviewer checks the selectable names and the members that always appear. Implementation tests check unknown names, returned members and authorisation.
<!-- verification:end -->
